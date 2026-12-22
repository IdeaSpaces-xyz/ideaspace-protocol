/**
 * The connector kind (PROPOSED, provisional): a repository whose root
 * Agreement declares `agreement: connector:repo:<root_node_id>`.
 *
 * Pure readings only. `checkConnector` reports which required field is
 * missing, which is wrong, and any value shaped like a secret, without ever
 * repeating it. `compareConnectorPins` lists what changed between two pins
 * and whether the move waits for the person's yes. Nothing here runs a
 * program, fetches, or writes. `readConnectorFiles` reads a local root's
 * files, outside `.git/`, without following symbolic links.
 *
 * Contract: `schema/connector.md`. Vectors: `conformance/connector/manifest.json`.
 */

import { promises as fs } from "node:fs";
import { join, resolve } from "node:path";
import { parseFrontmatter, stripFrontmatter } from "./frontmatter.js";
import { readRepositoryImage } from "./repository-image.js";
import { isValidRootNodeId } from "./root-identity.js";

export const CONNECTOR_KIND = "connector";
export const CONNECTOR_REFERENCE_PATTERN = /^connector:repo:n_(?:[0-9a-f]{12}|[0-9a-f]{24})$/;
export const CONNECTOR_NAME_MAX = 24;
export const CONNECTOR_SUMMARY_MAX = 140;
export const CONNECTOR_OFFER_MAX = 200;
/** The credential's five steps, in order. */
export const CONNECTOR_CREDENTIAL_STEPS = ["find", "valid", "sign_in", "held", "narrower"] as const;
export type ConnectorCredentialStep = (typeof CONNECTOR_CREDENTIAL_STEPS)[number];
export const CONNECTOR_LEVELS = ["none", "read_only", "read_and_change"] as const;
export type ConnectorLevel = (typeof CONNECTOR_LEVELS)[number];
/** The words a person reads for the three levels. Display only: a key never changes with them. */
export const CONNECTOR_LEVEL_WORDS: Record<ConnectorLevel, string> = {
  none: "None",
  read_only: "Read-only",
  read_and_change: "Read and change",
};
export const CONNECTOR_LEVEL_HOLDS = ["full", "partly", "nothing"] as const;
/** Who keeps the token (Proposed): the host, or the connector's own program. */
export const CONNECTOR_HELD_VIA = ["app", "own"] as const;
/** Kinds of place a program may keep a token in. Never a path or a value. */
export const CONNECTOR_HELD_PLACES = ["keychain", "file", "encrypted_file", "environment"] as const;
export const CONNECTOR_LOGO_PERMISSIONS = ["granted", "not needed", "not asked", "refused"] as const;
export const CONNECTOR_CUSTOM_FIELD_ID_PATTERN = /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/;
export const CONNECTOR_CUSTOM_FIELD_KINDS = ["text", "choice", "yes_no", "number"] as const;
export const CONNECTOR_CUSTOM_FIELDS_MAX = 8;
/** A custom field whose id names a secret: a sign-in belongs in the credential. */
export const CONNECTOR_CUSTOM_FIELD_SECRET_PATTERN = "(token|secret|password|passwd|api_?key|private_?key|credential)";

/**
 * Values shaped like a known secret. The list is a floor: it grows only by a
 * versioned change, and passing it proves nothing. Mirrored exactly by the
 * manifest's `secret_patterns`; a test holds them equal.
 */
export const CONNECTOR_SECRET_PATTERNS: ReadonlyArray<{ id: string; pattern: string }> = [
  { id: "github_token", pattern: "\\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})" },
  { id: "slack_token", pattern: "\\bxox[abposr]-[A-Za-z0-9-]{10,}" },
  { id: "aws_access_key", pattern: "\\b(?:AKIA|ASIA)[0-9A-Z]{16}\\b" },
  { id: "google_api_key", pattern: "\\bAIza[0-9A-Za-z_-]{35}" },
  { id: "model_api_key", pattern: "\\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}" },
  { id: "jwt", pattern: "\\beyJ[A-Za-z0-9_-]{10,}\\.eyJ[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}" },
  { id: "private_key", pattern: "-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----" },
  { id: "bearer", pattern: "\\b[Bb]earer\\s+[A-Za-z0-9._~+/-]{20,}" },
  { id: "authorization", pattern: "\\bAuthorization:\\s*(?:token|Basic)\\s+[A-Za-z0-9._~+/-]{16,}" },
];

/** Frontmatter keys named like a secret, compared case-insensitively at any depth. */
export const CONNECTOR_SECRET_KEYS: ReadonlyArray<string> = [
  "token",
  "secret",
  "password",
  "api_key",
  "apikey",
  "access_token",
  "refresh_token",
  "client_secret",
  "private_key",
];
/** A secret-named key's value is flagged when it is at least this long and has no whitespace. */
export const CONNECTOR_SECRET_VALUE_MIN = 8;

/** Changes that are presentation only, and so never wait for a yes. */
export const CONNECTOR_PRESENTATION_FIELDS: ReadonlyArray<string> = [
  "name",
  "summary",
  "connector.profile.maker",
  "connector.profile.program_name",
  "connector.profile.logo",
  "connector.profile.offer",
];

export type ConnectorProblemCode =
  | "agreement_unreadable"
  | "invalid_type"
  | "name_too_long"
  | "summary_too_long"
  | "invalid_root_node_id"
  | "reference_mismatch"
  | "invalid_held_via"
  | "invalid_held_place"
  | "held_conflict"
  | "invalid_level"
  | "invalid_default_level"
  | "invalid_permission"
  | "offer_too_long"
  | "offer_not_a_question"
  | "invalid_custom_field"
  | "too_many_custom_fields"
  | "custom_field_secret"
  | "image_problem"
  | "secret_value"
  | "secret_field";

export type ConnectorWarningCode = "held_outside_the_app" | "level_held_partly" | "level_held_by_nothing";

export interface ConnectorFinding {
  /** Dotted frontmatter path, when the finding is about a field. */
  field?: string;
  /** Repository-relative file, when the finding is about a file's text. */
  file?: string;
  /** 1-based line, for a `secret_value`. */
  line?: number;
  code: ConnectorProblemCode | ConnectorWarningCode;
  /** The image's own code, or the secret pattern's id. Never a secret's value. */
  detail?: string;
}

export interface ConnectorImageInput {
  status: "ok" | "none" | "problem";
  code?: string;
}

export interface ConnectorFile {
  /** Repository-relative, `/`-separated. */
  path: string;
  text: string;
}

export interface ConnectorFilesInput {
  /** Root `_agent/agreement.md`, or null when absent. */
  agreement_text: string | null;
  /** Root `README.md`, or null when absent. */
  readme_text?: string | null;
  /** The identity image's result. */
  image?: ConnectorImageInput;
  /** Every other file outside `.git/`, skills included. */
  files?: ReadonlyArray<ConnectorFile>;
}

export interface ConnectorCheck {
  connector: boolean;
  ready: boolean;
  missing: string[];
  problems: ConnectorFinding[];
  warnings: ConnectorFinding[];
}

const AGREEMENT_FILE = "_agent/agreement.md";
const README_FILE = "README.md";
const ASSETS_PREFIX = "_assets/";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const absent = (v: unknown): boolean => v === undefined || v === null;
const oneOf = (list: readonly unknown[], v: unknown): boolean => list.includes(v);

/** True when an `agreement` reference names the connector kind (by its kind word). */
export function isConnectorReference(value: unknown): boolean {
  return typeof value === "string" && value.trim().startsWith(`${CONNECTOR_KIND}:`);
}

/**
 * Lines of `text` that match a secret pattern. Returns the line and the
 * pattern id; the matched text is never returned.
 */
export function findSecretValues(text: string, file: string): ConnectorFinding[] {
  const found: ConnectorFinding[] = [];
  const patterns = CONNECTOR_SECRET_PATTERNS.map((p) => ({ id: p.id, re: new RegExp(p.pattern) }));
  text.split(/\r?\n/).forEach((lineText, index) => {
    for (const { id, re } of patterns) {
      if (re.test(lineText)) found.push({ file, line: index + 1, code: "secret_value", detail: id });
    }
  });
  return found;
}

/** Frontmatter keys named like a secret whose value is token-shaped. */
export function findSecretFields(value: unknown, file: string): ConnectorFinding[] {
  const found: ConnectorFinding[] = [];
  const keys = new Set(CONNECTOR_SECRET_KEYS);
  const walk = (v: unknown, path: string): void => {
    if (Array.isArray(v)) {
      v.forEach((item, i) => walk(item, `${path}[${i}]`));
      return;
    }
    if (!isObj(v)) return;
    for (const [key, child] of Object.entries(v)) {
      const here = path ? `${path}.${key}` : key;
      if (
        keys.has(key.toLowerCase()) &&
        typeof child === "string" &&
        child.length >= CONNECTOR_SECRET_VALUE_MIN &&
        !/\s/.test(child)
      ) {
        found.push({ file, field: here, code: "secret_field" });
      }
      walk(child, here);
    }
  };
  walk(value, "");
  return found;
}

function scanFile(path: string, text: string): ConnectorFinding[] {
  const found: ConnectorFinding[] = [];
  if (path.toLowerCase().endsWith(".md")) {
    const fm = parseFrontmatter(text);
    if (fm) found.push(...findSecretFields(fm, path));
  }
  found.push(...findSecretValues(text, path));
  return found;
}

/** Check a connector's files. Pure: no I/O, no network, no program run. */
export function checkConnector(input: ConnectorFilesInput): ConnectorCheck {
  const notConnector = (problems: ConnectorFinding[] = []): ConnectorCheck => ({
    connector: false,
    ready: false,
    missing: [],
    problems,
    warnings: [],
  });
  if (absent(input.agreement_text)) return notConnector();
  const fm = parseFrontmatter(input.agreement_text as string);
  if (!fm) return notConnector([{ file: AGREEMENT_FILE, code: "agreement_unreadable" }]);
  if (!isConnectorReference(fm.agreement)) return notConnector();

  const missing: string[] = [];
  const problems: ConnectorFinding[] = [];
  const warnings: ConnectorFinding[] = [];
  const wrongType = (field: string): void => {
    problems.push({ field, code: "invalid_type" });
  };
  /** Required object: returns it, or records it missing / wrong. */
  const needObject = (v: unknown, field: string): Obj | null => {
    if (absent(v)) missing.push(field);
    else if (!isObj(v)) wrongType(field);
    else return v;
    return null;
  };
  /** Required text. */
  const needText = (v: unknown, field: string): void => {
    if (absent(v)) missing.push(field);
    else if (!isText(v)) wrongType(field);
  };

  if (!CONNECTOR_REFERENCE_PATTERN.test(String(fm.agreement).trim()))
    problems.push({ field: "agreement", code: "reference_mismatch" });

  // name and summary
  for (const [field, max, code] of [
    ["name", CONNECTOR_NAME_MAX, "name_too_long"],
    ["summary", CONNECTOR_SUMMARY_MAX, "summary_too_long"],
  ] as const) {
    const v = fm[field];
    if (absent(v) || (typeof v === "string" && v.trim() === "")) missing.push(field);
    else if (typeof v !== "string") wrongType(field);
    else if (v.trim().length > max) problems.push({ field, code });
  }

  // identity
  if (absent(fm.root_node_id)) missing.push("root_node_id");
  else if (!isValidRootNodeId(fm.root_node_id)) problems.push({ field: "root_node_id", code: "invalid_root_node_id" });

  // the logo: the identity image
  const image = input.image ?? { status: "none" };
  if (image.status === "none") missing.push("image");
  else if (image.status === "problem")
    problems.push({ file: README_FILE, field: "image", code: "image_problem", ...(image.code ? { detail: image.code } : {}) });

  const block = needObject(fm.connector, "connector");
  if (block) {
    // the credential, in five steps
    const cred = needObject(block.credential, "connector.credential");
    if (cred) {
      needText(cred.kind, "connector.credential.kind");
      for (const step of CONNECTOR_CREDENTIAL_STEPS) {
        const field = `connector.credential.${step}`;
        const s = needObject(cred[step], field);
        if (!s) continue;
        needText(s.plain, `${field}.plain`);
        if (step === "held") {
          if (absent(s.only_the_app_reads)) missing.push(`${field}.only_the_app_reads`);
          else if (typeof s.only_the_app_reads !== "boolean") wrongType(`${field}.only_the_app_reads`);
          else if (s.only_the_app_reads === false)
            warnings.push({ field: `${field}.only_the_app_reads`, code: "held_outside_the_app" });
          checkHeldVia(s, field, missing, problems);
        }
        if (step === "narrower") {
          const levels = needObject(s.levels, `${field}.levels`);
          if (levels) checkLevels(levels, `${field}.levels`, missing, problems, warnings);
        }
      }
    }

    // the profile
    const profile = needObject(block.profile, "connector.profile");
    if (profile) {
      needText(profile.maker, "connector.profile.maker");
      if (!absent(profile.program_name) && !isText(profile.program_name)) wrongType("connector.profile.program_name");
      if (!absent(profile.offer)) {
        if (!isText(profile.offer)) wrongType("connector.profile.offer");
        else {
          if (profile.offer.trim().length > CONNECTOR_OFFER_MAX)
            problems.push({ field: "connector.profile.offer", code: "offer_too_long" });
          if (!profile.offer.trim().endsWith("?"))
            problems.push({ field: "connector.profile.offer", code: "offer_not_a_question" });
        }
      }
      if (!absent(profile.logo)) {
        if (!isObj(profile.logo)) wrongType("connector.profile.logo");
        else if (!absent(profile.logo.permission) && !oneOf(CONNECTOR_LOGO_PERMISSIONS, profile.logo.permission))
          problems.push({ field: "connector.profile.logo.permission", code: "invalid_permission" });
      }
    }

    // custom fields: the questions, never the answers
    if (!absent(block.custom_fields)) {
      if (!isObj(block.custom_fields)) wrongType("connector.custom_fields");
      else checkCustomFields(block.custom_fields, problems);
    }

    if (!absent(block.line) && !isText(block.line)) wrongType("connector.line");
  }

  // no secret, anywhere
  problems.push(...scanFile(AGREEMENT_FILE, input.agreement_text as string));
  if (typeof input.readme_text === "string") problems.push(...scanFile(README_FILE, input.readme_text));
  for (const file of input.files ?? []) problems.push(...scanFile(file.path, file.text));

  return { connector: true, ready: missing.length === 0 && problems.length === 0, missing, problems, warnings };
}

function checkHeldVia(held: Obj, field: string, missing: string[], problems: ConnectorFinding[]): void {
  if (absent(held.via)) return;
  if (!oneOf(CONNECTOR_HELD_VIA, held.via)) {
    problems.push({ field: `${field}.via`, code: "invalid_held_via" });
    return;
  }
  if (held.via !== "own") return;
  if (held.only_the_app_reads === true) problems.push({ field: `${field}.via`, code: "held_conflict" });
  if (absent(held.program)) missing.push(`${field}.program`);
  else if (!isText(held.program)) problems.push({ field: `${field}.program`, code: "invalid_type" });
  if (absent(held.places)) missing.push(`${field}.places`);
  else if (
    !Array.isArray(held.places) ||
    held.places.length === 0 ||
    !held.places.every((p) => oneOf(CONNECTOR_HELD_PLACES, p))
  )
    problems.push({ field: `${field}.places`, code: "invalid_held_place" });
  if (absent(held.told_by)) missing.push(`${field}.told_by`);
  else if (!isObj(held.told_by)) problems.push({ field: `${field}.told_by`, code: "invalid_type" });
  else if (absent(held.told_by.plain)) missing.push(`${field}.told_by.plain`);
  else if (!isText(held.told_by.plain)) problems.push({ field: `${field}.told_by.plain`, code: "invalid_type" });
}

function checkLevels(
  levels: Obj,
  field: string,
  missing: string[],
  problems: ConnectorFinding[],
  warnings: ConnectorFinding[],
): void {
  if (absent(levels.default)) missing.push(`${field}.default`);
  else if (!oneOf(CONNECTOR_LEVELS, levels.default))
    problems.push({ field: `${field}.default`, code: "invalid_default_level" });

  const by = levels.enforced_by;
  if (absent(by)) {
    missing.push(`${field}.enforced_by`);
    return;
  }
  if (!isObj(by)) {
    problems.push({ field: `${field}.enforced_by`, code: "invalid_type" });
    return;
  }
  for (const level of CONNECTOR_LEVELS) {
    const here = `${field}.enforced_by.${level}`;
    const hold = by[level];
    if (!isObj(hold) || !oneOf(CONNECTOR_LEVEL_HOLDS, hold.held) || !isText(hold.by)) {
      problems.push({ field: here, code: "invalid_level" });
      continue;
    }
    if (hold.held === "partly") warnings.push({ field: here, code: "level_held_partly" });
    if (hold.held === "nothing") warnings.push({ field: here, code: "level_held_by_nothing" });
  }
}

function checkCustomFields(custom: Obj, problems: ConnectorFinding[]): void {
  if (!absent(custom.values_live) && !isText(custom.values_live))
    problems.push({ field: "connector.custom_fields.values_live", code: "invalid_type" });
  if (absent(custom.fields)) return;
  if (!Array.isArray(custom.fields)) {
    problems.push({ field: "connector.custom_fields.fields", code: "invalid_type" });
    return;
  }
  if (custom.fields.length > CONNECTOR_CUSTOM_FIELDS_MAX)
    problems.push({ field: "connector.custom_fields.fields", code: "too_many_custom_fields" });
  const secret = new RegExp(CONNECTOR_CUSTOM_FIELD_SECRET_PATTERN, "i");
  const seen = new Set<string>();
  custom.fields.forEach((f, i) => {
    const field = `connector.custom_fields.fields[${i}]`;
    const id = isObj(f) && typeof f.id === "string" ? f.id : null;
    if (
      !isObj(f) ||
      id === null ||
      !CONNECTOR_CUSTOM_FIELD_ID_PATTERN.test(id) ||
      seen.has(id) ||
      !isText(f.label) ||
      (!absent(f.kind) && !oneOf(CONNECTOR_CUSTOM_FIELD_KINDS, f.kind))
    ) {
      problems.push({ field, code: "invalid_custom_field" });
    }
    if (id !== null) {
      if (secret.test(id)) problems.push({ field, code: "custom_field_secret" });
      seen.add(id);
    }
  });
}

async function walkFiles(root: string, dir: string, out: ConnectorFile[]): Promise<void> {
  let entries: import("node:fs").Dirent[];
  try {
    entries = await fs.readdir(join(root, dir), { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
    throw error;
  }
  entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const rel = dir ? `${dir}/${entry.name}` : entry.name;
    if (!dir && entry.name === ".git") continue;
    // Dirent reports a symbolic link as neither a file nor a directory: never followed.
    if (entry.isDirectory()) await walkFiles(root, rel, out);
    else if (entry.isFile()) out.push({ path: rel, text: await fs.readFile(join(root, rel), "utf-8") });
  }
}

/**
 * The files a connector check reads, from a local repository root: the root
 * Agreement, the README, the identity image's result, and every other file
 * outside `.git/`. Symbolic links are not followed. Reads only.
 */
export async function readConnectorFiles(root: string): Promise<Required<ConnectorFilesInput>> {
  const base = resolve(root);
  const all: ConnectorFile[] = [];
  await walkFiles(base, "", all);
  const image = await readRepositoryImage(base);
  const text = (path: string): string | null => all.find((f) => f.path === path)?.text ?? null;
  return {
    agreement_text: text(AGREEMENT_FILE),
    readme_text: text(README_FILE),
    image: image.status === "problem" ? { status: "problem", code: image.code } : { status: image.status },
    files: all.filter((f) => f.path !== AGREEMENT_FILE && f.path !== README_FILE),
  };
}

/** Read and check a local connector repository. Reads only; runs nothing. */
export async function readConnector(root: string): Promise<ConnectorCheck> {
  return checkConnector(await readConnectorFiles(root));
}

// ---------------------------------------------------------------------------
// Pins

export interface ConnectorPin {
  root_node_id: string;
  commit: string;
}

export interface ConnectorSnapshot extends ConnectorFilesInput {
  pin: ConnectorPin;
}

export interface ConnectorChange {
  field: string;
  needs_yes: boolean;
}

export interface ConnectorPinComparison {
  same_connector: boolean;
  changed: ConnectorChange[];
  needs_yes: boolean;
}

/** True when a change at this field is presentation only and moves without a yes. */
export function isPresentationField(field: string): boolean {
  return (
    CONNECTOR_PRESENTATION_FIELDS.some((p) => field === p || field.startsWith(`${p}.`)) ||
    field.startsWith(`${README_FILE}#`) ||
    field.startsWith(ASSETS_PREFIX)
  );
}

function flatten(value: unknown, prefix: string, out: Map<string, string>): void {
  if (isObj(value) && Object.keys(value).length > 0) {
    for (const [key, child] of Object.entries(value)) flatten(child, prefix ? `${prefix}.${key}` : key, out);
    return;
  }
  out.set(prefix, JSON.stringify(value ?? null));
}

function fieldsOf(snapshot: ConnectorSnapshot): Map<string, string> {
  const out = new Map<string, string>();
  const text = snapshot.agreement_text ?? "";
  for (const [key, value] of Object.entries(parseFrontmatter(text) ?? {})) flatten(value, key, out);
  out.set(`${AGREEMENT_FILE}#body`, JSON.stringify(stripFrontmatter(text)));
  if (typeof snapshot.readme_text === "string") {
    for (const [key, value] of Object.entries(parseFrontmatter(snapshot.readme_text) ?? {}))
      flatten(value, `${README_FILE}#${key}`, out);
    out.set(`${README_FILE}#body`, JSON.stringify(stripFrontmatter(snapshot.readme_text)));
  }
  for (const file of snapshot.files ?? []) out.set(file.path, JSON.stringify(file.text));
  return out;
}

/**
 * What changed between two pins of a connector, and whether moving the pin
 * waits for the person's yes. Fails closed: only presentation moves alone.
 */
export function compareConnectorPins(before: ConnectorSnapshot, after: ConnectorSnapshot): ConnectorPinComparison {
  const isConnector = (s: ConnectorSnapshot): boolean => {
    const fm = s.agreement_text ? parseFrontmatter(s.agreement_text) : null;
    return !!fm && isConnectorReference(fm.agreement);
  };
  const same_connector =
    isConnector(before) && isConnector(after) && before.pin.root_node_id === after.pin.root_node_id;

  const a = fieldsOf(before);
  const b = fieldsOf(after);
  const fields = [...new Set([...a.keys(), ...b.keys()])].filter((f) => a.get(f) !== b.get(f)).sort();
  const changed = fields.map((field) => ({ field, needs_yes: !isPresentationField(field) }));
  return { same_connector, changed, needs_yes: !same_connector || changed.some((c) => c.needs_yes) };
}
