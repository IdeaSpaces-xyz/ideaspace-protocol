/**
 * The connector kind (PROPOSED, provisional): a repository whose root
 * Agreement declares `agreement: connector:repo:<root_node_id>`.
 *
 * Pure readings only. `checkConnector` reports which required field is
 * missing, which is wrong, and any value shaped like a secret, without ever
 * repeating it. `compareConnectorPins` lists what changed between two pins
 * and whether the move waits for the person's yes. Nothing here runs a
 * program, opens a sign-in, fetches, or writes. `readConnector` reads the
 * files a check needs from a local root, and nothing else.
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
export const CONNECTOR_LEVELS = ["none", "read_only", "read_and_change"] as const;
export type ConnectorLevel = (typeof CONNECTOR_LEVELS)[number];
/** The words a person reads for the three levels. */
export const CONNECTOR_LEVEL_WORDS: Record<ConnectorLevel, string> = {
  none: "None",
  read_only: "Read-only",
  read_and_change: "Read and change",
};
export const CONNECTOR_LEVEL_HOLDS = ["full", "partly", "nothing"] as const;
export const CONNECTOR_HELD_BY = ["program", "app"] as const;
export const CONNECTOR_LOGO_PERMISSIONS = ["granted", "not needed", "not asked", "refused"] as const;
export const CONNECTOR_SETTING_ID_PATTERN = /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/;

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

export type ConnectorProblemCode =
  | "agreement_unreadable"
  | "invalid_type"
  | "name_too_long"
  | "summary_too_long"
  | "invalid_root_node_id"
  | "reference_mismatch"
  | "invalid_held_by"
  | "invalid_step"
  | "invalid_level"
  | "invalid_default_level"
  | "invalid_permission"
  | "invalid_setting"
  | "image_problem"
  | "secret_value"
  | "secret_field";

export type ConnectorWarningCode = "level_held_partly" | "level_held_by_nothing";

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

export interface ConnectorFilesInput {
  /** Root `_agent/agreement.md`, or null when absent. */
  agreement_text: string | null;
  /** Root `README.md`, or null when absent. */
  readme_text?: string | null;
  /** The identity image's result. */
  image?: ConnectorImageInput;
  /** Every file under `_agent/skills/`, repository-relative. */
  skills?: ReadonlyArray<{ path: string; text: string }>;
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

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

/** True when an `agreement` reference names the connector kind (by form). */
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
export function findSecretFields(value: unknown, file: string, prefix = ""): ConnectorFinding[] {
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
  walk(value, prefix);
  return found;
}

function checkStep(value: unknown, field: string, problems: ConnectorFinding[]): void {
  if (!isObj(value) || !isText(value.how)) {
    problems.push({ field, code: "invalid_type" });
    return;
  }
  const hasRun = value.run !== undefined;
  const hasPath = value.path !== undefined;
  const runOk =
    !hasRun ||
    (Array.isArray(value.run) && value.run.length > 0 && value.run.every((a) => typeof a === "string"));
  const pathOk = !hasPath || isText(value.path);
  if ((hasRun && hasPath) || !runOk || !pathOk) problems.push({ field, code: "invalid_step" });
}

function checkSteps(
  value: unknown,
  field: string,
  missing: string[],
  problems: ConnectorFinding[],
): void {
  if (value === undefined || value === null) {
    missing.push(field);
    return;
  }
  if (!Array.isArray(value)) {
    problems.push({ field, code: "invalid_type" });
    return;
  }
  if (value.length === 0) {
    missing.push(field);
    return;
  }
  value.forEach((step, i) => checkStep(step, `${field}[${i}]`, problems));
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
  if (input.agreement_text === null || input.agreement_text === undefined) return notConnector();
  const fm = parseFrontmatter(input.agreement_text);
  if (!fm) return notConnector([{ file: AGREEMENT_FILE, code: "agreement_unreadable" }]);
  if (!isConnectorReference(fm.agreement)) return notConnector();

  const missing: string[] = [];
  const problems: ConnectorFinding[] = [];
  const warnings: ConnectorFinding[] = [];

  const reference = String(fm.agreement).trim();
  if (!CONNECTOR_REFERENCE_PATTERN.test(reference)) problems.push({ field: "agreement", code: "reference_mismatch" });

  // name and summary
  for (const [field, max, code] of [
    ["name", CONNECTOR_NAME_MAX, "name_too_long"],
    ["summary", CONNECTOR_SUMMARY_MAX, "summary_too_long"],
  ] as const) {
    const v = fm[field];
    if (v === undefined || v === null || (typeof v === "string" && v.trim() === "")) missing.push(field);
    else if (typeof v !== "string") problems.push({ field, code: "invalid_type" });
    else if (v.trim().length > max) problems.push({ field, code });
  }

  // identity
  if (fm.root_node_id === undefined || fm.root_node_id === null) missing.push("root_node_id");
  else if (!isValidRootNodeId(fm.root_node_id)) problems.push({ field: "root_node_id", code: "invalid_root_node_id" });

  // logo: the identity image
  const image = input.image ?? { status: "none" };
  if (image.status === "none") missing.push("image");
  else if (image.status === "problem")
    problems.push({ file: README_FILE, field: "image", code: "image_problem", ...(image.code ? { detail: image.code } : {}) });

  // the connector block
  const block = fm.connector;
  if (block === undefined || block === null) {
    missing.push("connector");
  } else if (!isObj(block)) {
    problems.push({ field: "connector", code: "invalid_type" });
  } else {
    if (block.maker === undefined || block.maker === null) missing.push("connector.maker");
    else if (!isText(block.maker)) problems.push({ field: "connector.maker", code: "invalid_type" });

    for (const key of ["program", "line"] as const) {
      if (block[key] !== undefined && !isText(block[key])) problems.push({ field: `connector.${key}`, code: "invalid_type" });
    }

    if (block.logo !== undefined) {
      if (!isObj(block.logo)) problems.push({ field: "connector.logo", code: "invalid_type" });
      else if (
        block.logo.permission !== undefined &&
        !(CONNECTOR_LOGO_PERMISSIONS as readonly unknown[]).includes(block.logo.permission)
      )
        problems.push({ field: "connector.logo.permission", code: "invalid_permission" });
    }

    // credential
    const cred = block.credential;
    if (cred === undefined || cred === null) missing.push("connector.credential");
    else if (!isObj(cred)) problems.push({ field: "connector.credential", code: "invalid_type" });
    else {
      if (cred.kind === undefined || cred.kind === null) missing.push("connector.credential.kind");
      else if (!isText(cred.kind)) problems.push({ field: "connector.credential.kind", code: "invalid_type" });

      if (cred.held === undefined || cred.held === null) missing.push("connector.credential.held");
      else if (!isObj(cred.held)) problems.push({ field: "connector.credential.held", code: "invalid_type" });
      else if (cred.held.by === undefined || cred.held.by === null) missing.push("connector.credential.held.by");
      else if (!(CONNECTOR_HELD_BY as readonly unknown[]).includes(cred.held.by))
        problems.push({ field: "connector.credential.held.by", code: "invalid_held_by" });

      checkSteps(cred.find, "connector.credential.find", missing, problems);
      checkSteps(cred.check, "connector.credential.check", missing, problems);
      for (const key of ["connect", "cut"] as const) {
        if (cred[key] !== undefined) checkStep(cred[key], `connector.credential.${key}`, problems);
      }
    }

    // levels
    const levels = block.levels;
    if (levels === undefined || levels === null) missing.push("connector.levels");
    else if (!isObj(levels)) problems.push({ field: "connector.levels", code: "invalid_type" });
    else {
      if (levels.default === undefined || levels.default === null) missing.push("connector.levels.default");
      else if (!(CONNECTOR_LEVELS as readonly unknown[]).includes(levels.default))
        problems.push({ field: "connector.levels.default", code: "invalid_default_level" });

      const by = levels.enforced_by;
      if (by === undefined || by === null) missing.push("connector.levels.enforced_by");
      else if (!isObj(by)) problems.push({ field: "connector.levels.enforced_by", code: "invalid_type" });
      else {
        for (const level of CONNECTOR_LEVELS) {
          const field = `connector.levels.enforced_by.${level}`;
          const hold = by[level];
          if (
            !isObj(hold) ||
            !(CONNECTOR_LEVEL_HOLDS as readonly unknown[]).includes(hold.held) ||
            !isText(hold.by)
          ) {
            problems.push({ field, code: "invalid_level" });
            continue;
          }
          if (hold.held === "partly") warnings.push({ field, code: "level_held_partly" });
          if (hold.held === "nothing") warnings.push({ field, code: "level_held_by_nothing" });
        }
      }
    }

    // detection
    if (block.detect !== undefined) {
      const detect = block.detect;
      if (!isObj(detect)) problems.push({ field: "connector.detect", code: "invalid_type" });
      else {
        if (detect.places !== undefined) {
          if (!Array.isArray(detect.places)) problems.push({ field: "connector.detect.places", code: "invalid_type" });
          else detect.places.forEach((s, i) => checkStep(s, `connector.detect.places[${i}]`, problems));
        }
        if (detect.never !== undefined && !(Array.isArray(detect.never) && detect.never.every((s) => typeof s === "string")))
          problems.push({ field: "connector.detect.never", code: "invalid_type" });
        if (detect.offer !== undefined && !isText(detect.offer))
          problems.push({ field: "connector.detect.offer", code: "invalid_type" });
      }
    }

    // settings: definitions only
    if (block.settings !== undefined) {
      if (!Array.isArray(block.settings)) problems.push({ field: "connector.settings", code: "invalid_type" });
      else {
        const seen = new Set<string>();
        block.settings.forEach((s, i) => {
          const field = `connector.settings[${i}]`;
          if (
            !isObj(s) ||
            typeof s.id !== "string" ||
            !CONNECTOR_SETTING_ID_PATTERN.test(s.id) ||
            seen.has(s.id) ||
            !isText(s.label) ||
            (s.required !== undefined && typeof s.required !== "boolean")
          ) {
            problems.push({ field, code: "invalid_setting" });
          }
          if (isObj(s) && typeof s.id === "string") seen.add(s.id);
        });
      }
    }

    if (block.profile !== undefined && !isObj(block.profile))
      problems.push({ field: "connector.profile", code: "invalid_type" });
  }

  // no secret, anywhere
  problems.push(...findSecretFields(fm, AGREEMENT_FILE));
  problems.push(...findSecretValues(input.agreement_text, AGREEMENT_FILE));
  if (typeof input.readme_text === "string") {
    const readmeFm = parseFrontmatter(input.readme_text);
    if (readmeFm) problems.push(...findSecretFields(readmeFm, README_FILE));
    problems.push(...findSecretValues(input.readme_text, README_FILE));
  }
  for (const skill of input.skills ?? []) {
    const skillFm = parseFrontmatter(skill.text);
    if (skillFm) problems.push(...findSecretFields(skillFm, skill.path));
    problems.push(...findSecretValues(skill.text, skill.path));
  }

  return { connector: true, ready: missing.length === 0 && problems.length === 0, missing, problems, warnings };
}

async function readOptional(path: string): Promise<string | null> {
  try {
    const stat = await fs.lstat(path);
    if (!stat.isFile()) return null;
    return await fs.readFile(path, "utf-8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

async function listSkillFiles(root: string, dir: string): Promise<Array<{ path: string; text: string }>> {
  const out: Array<{ path: string; text: string }> = [];
  let entries: import("node:fs").Dirent[];
  try {
    entries = await fs.readdir(join(root, dir), { withFileTypes: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return out;
    throw error;
  }
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) out.push(...(await listSkillFiles(root, rel)));
    else if (entry.isFile()) out.push({ path: rel, text: await fs.readFile(join(root, rel), "utf-8") });
  }
  return out;
}

/** The files a connector check reads, from a local repository root. */
export async function readConnectorFiles(root: string): Promise<Required<ConnectorFilesInput>> {
  const base = resolve(root);
  const image = await readRepositoryImage(base);
  return {
    agreement_text: await readOptional(join(base, AGREEMENT_FILE)),
    readme_text: await readOptional(join(base, README_FILE)),
    image: image.status === "problem" ? { status: "problem", code: image.code } : { status: image.status },
    skills: await listSkillFiles(base, "_agent/skills"),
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

/** Changes that are presentation only, and so never wait for a yes. */
export function isPresentationField(field: string): boolean {
  return (
    field === "name" ||
    field === "summary" ||
    field === "connector.maker" ||
    field === "connector.program" ||
    field === "connector.logo" ||
    field.startsWith("connector.logo.") ||
    field.startsWith(`${README_FILE}#`)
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
  const fm = parseFrontmatter(text) ?? {};
  for (const [key, value] of Object.entries(fm)) flatten(value, key, out);
  out.set(`${AGREEMENT_FILE}#body`, JSON.stringify(stripFrontmatter(text)));
  if (typeof snapshot.readme_text === "string") {
    const readmeFm = parseFrontmatter(snapshot.readme_text) ?? {};
    for (const [key, value] of Object.entries(readmeFm)) flatten(value, `${README_FILE}#${key}`, out);
    out.set(`${README_FILE}#body`, JSON.stringify(stripFrontmatter(snapshot.readme_text)));
  }
  for (const skill of snapshot.skills ?? []) out.set(skill.path, JSON.stringify(skill.text));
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
