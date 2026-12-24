/**
 * The Connector kind's shape: what a connector repository declares, checked from its files alone
 * (`schema/connector.md`, vectors in `conformance/connector/`).
 *
 * A connector is a repository whose root Agreement declares the Connector kind
 * (`connector:repo:n_0f751b3a0d17b9028f87f8f3`). This module reads the text of its files and says
 * what is missing, what is wrong, and any value shaped like a secret, without repeating it. It also
 * reads the three declarations a host acts on (`get`, `sign_in`, `run`), each with a mode, and says
 * whether each is usable. It is pure: it runs no program, opens no sign-in, sends nothing, reads no
 * disk and writes nothing; a host reads the folder within the bounds below and passes the text in.
 * It never throws: what it can't read is "could not check".
 *
 * Moved from the kind repository's `check/connector-check.mjs` at 29adba4, with the same constants,
 * so the same vectors pass.
 */

import { parseDocument } from "yaml";

export const KIND_ID = "n_0f751b3a0d17b9028f87f8f3";
export const KIND_REFERENCE = `connector:repo:${KIND_ID}`;
export const REFERENCE_PATTERN = /^connector:repo:n_(?:[0-9a-f]{12}|[0-9a-f]{24})$/;
export const ROOT_NODE_ID_PATTERN = /^n_(?:[0-9a-f]{12}|[0-9a-f]{24})$/;
export const CREDENTIAL_STEPS = ["find", "valid", "sign_in", "held", "narrower"] as const;
export type CredentialStep = (typeof CREDENTIAL_STEPS)[number];
export const KEPT_BY = ["host", "own"] as const;
/** Kinds of place the check knows. Any other reads as "can't tell", never as an error. */
export const KNOWN_PLACES = ["keychain", "file", "encrypted_file", "environment"] as const;
export type Place = (typeof KNOWN_PLACES)[number];
export const LEVELS = ["none", "read_only", "read_and_change"] as const;
export type KindLevel = (typeof LEVELS)[number];
export const LEVEL_HOLDS = ["full", "partly", "nothing"] as const;
export const LOGO_PERMISSIONS = ["granted", "not needed", "not asked", "refused"] as const;
export const CUSTOM_FIELD_ID_PATTERN = /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/;
export const CUSTOM_FIELD_SECRET_PATTERN = "(token|secret|password|passwd|api_?key|private_?key|credential)";

/** The secret shapes this check looks for: a floor, not a proof. */
export const SECRET_PATTERNS: ReadonlyArray<{ id: string; pattern: string }> = [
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
export const SECRET_KEYS: readonly string[] = ["token", "secret", "password", "api_key", "apikey", "access_token", "refresh_token", "client_secret", "private_key"];
export const SECRET_VALUE_MIN = 8;

/** How much of a folder the check reads, at most. Past any of these it can't check. */
export const MAX_FILES = 200;
export const MAX_FILE_BYTES = 256 * 1024;
export const MAX_TOTAL_BYTES = 1024 * 1024;

/** The only changes that move a pin without a yes: the logo. */
export const MOVES_ALONE: readonly string[] = ["README.md#image", "_assets/", "connector.profile.logo"];

export const AGREEMENT = "_agent/agreement.md";
export const README = "README.md";

export interface Finding { field?: string; file?: string; line?: number; code: string; detail?: string }
export interface Check {
  connector: boolean;
  ready: boolean;
  missing: string[];
  problems: Finding[];
  warnings: Finding[];
  /** For a connector: the kind version it was made for, and the one this module reads. */
  kind_version?: KindVersion;
  /** For a connector: each of `get`, `sign_in` and `run` it declares, and whether a host can use it. */
  holes?: Holes;
}
export interface FileText { path: string; text: string }
export interface ConnectorFiles { agreement_text: string | null; readme_text?: string | null; files?: readonly FileText[] }
export interface Change { field: string; needs_yes: boolean }
export interface PinComparison { same_connector: boolean; changed: Change[]; needs_yes: boolean }
export interface Snapshot extends ConnectorFiles { pin: { root_node_id: string; commit: string } }

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const absent = (v: unknown): boolean => v === undefined || v === null;
const oneOf = (list: readonly unknown[], v: unknown): boolean => list.includes(v);

/** Leading YAML frontmatter as an object, or null when there is none, it doesn't parse, or it uses an alias. */
export function parseFrontmatter(text: string): Obj | null {
  const lines = text.split("\n");
  if (lines[0]?.replace(/\r$/, "") !== "---") return null;
  const end = lines.findIndex((l, i) => i > 0 && l.replace(/\r$/, "") === "---");
  if (end < 0) return null;
  try {
    const doc = parseDocument(lines.slice(1, end).map((l) => l.replace(/\r$/, "")).join("\n"));
    if (doc.errors.length) return null;
    // No alias is expanded: a few lines of YAML can otherwise grow without bound.
    const value: unknown = doc.toJS({ maxAliasCount: 0 });
    return isObj(value) ? value : null;
  } catch {
    return null;
  }
}

export function bodyOf(text: string): string {
  const lines = text.split("\n");
  if (lines[0]?.replace(/\r$/, "") !== "---") return text;
  const end = lines.findIndex((l, i) => i > 0 && l.replace(/\r$/, "") === "---");
  return end < 0 ? text : lines.slice(end + 1).join("\n");
}

export const isConnectorReference = (v: unknown): boolean => typeof v === "string" && v.trim().startsWith("connector:");

/** Lines matching a secret shape: the line and the shape's id, never the text. */
export function findSecretValues(text: string, file: string): Finding[] {
  const found: Finding[] = [];
  const shapes = SECRET_PATTERNS.map((p) => ({ id: p.id, re: new RegExp(p.pattern) }));
  text.split(/\r?\n/).forEach((line, i) => {
    for (const { id, re } of shapes) if (re.test(line)) found.push({ file, line: i + 1, code: "secret_value", detail: id });
  });
  return found;
}

/** Keys named like a secret, holding a token-shaped string. */
export function findSecretFields(value: unknown, file: string): Finding[] {
  const found: Finding[] = [];
  const keys = new Set(SECRET_KEYS);
  const walk = (v: unknown, path: string): void => {
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`)); return; }
    if (!isObj(v)) return;
    for (const [k, child] of Object.entries(v)) {
      const here = path ? `${path}.${k}` : k;
      if (keys.has(k.toLowerCase()) && typeof child === "string" && child.length >= SECRET_VALUE_MIN && !/\s/.test(child))
        found.push({ file, field: here, code: "secret_field" });
      walk(child, here);
    }
  };
  walk(value, "");
  return found;
}

function scan(path: string, text: string): Finding[] {
  const found: Finding[] = [];
  if (path.toLowerCase().endsWith(".md")) {
    const fm = parseFrontmatter(text);
    if (fm) found.push(...findSecretFields(fm, path));
  }
  return [...found, ...findSecretValues(text, path)];
}

/** What the check says when it can't check: never ready. */
export const couldNotCheck = (detail?: string): Check => ({
  connector: false, ready: false, missing: [], warnings: [],
  problems: [{ code: "could_not_check", ...(detail ? { detail } : {}) }],
});

/** Check a connector's files. Pure, and it never throws: what it can't read is "could not check". */
export function checkConnector(input: ConnectorFiles): Check {
  try {
    return checkFiles(input);
  } catch {
    return couldNotCheck();
  }
}

function checkFiles(input: ConnectorFiles): Check {
  const none = (problems: Finding[] = []): Check => ({ connector: false, ready: false, missing: [], problems, warnings: [] });
  if (absent(input.agreement_text)) return none();
  const agreementText = input.agreement_text as string;
  const fm = parseFrontmatter(agreementText);
  if (!fm) return none([{ file: AGREEMENT, code: "agreement_unreadable" }]);
  if (!isConnectorReference(fm.agreement)) return none();

  const missing: string[] = [];
  const problems: Finding[] = [];
  const warnings: Finding[] = [];
  const wrong = (field: string): void => { problems.push({ field, code: "invalid_type" }); };
  const object = (v: unknown, field: string): Obj | null => {
    if (absent(v)) missing.push(field);
    else if (!isObj(v)) wrong(field);
    else return v;
    return null;
  };
  const text = (v: unknown, field: string): void => {
    if (absent(v)) missing.push(field);
    else if (!isText(v)) wrong(field);
  };
  const optionalText = (v: unknown, field: string): void => {
    if (!absent(v) && !isText(v)) wrong(field);
  };

  if (!REFERENCE_PATTERN.test(String(fm.agreement).trim())) problems.push({ field: "agreement", code: "reference_mismatch" });
  text(fm.name, "name");
  optionalText(fm.summary, "summary");
  if (absent(fm.root_node_id)) missing.push("root_node_id");
  else if (typeof fm.root_node_id !== "string" || !ROOT_NODE_ID_PATTERN.test(fm.root_node_id))
    problems.push({ field: "root_node_id", code: "invalid_root_node_id" });

  const block = object(fm.connector, "connector");
  if (block) {
    const cred = object(block.credential, "connector.credential");
    if (cred) {
      text(cred.kind, "connector.credential.kind");
      for (const step of CREDENTIAL_STEPS) {
        const field = `connector.credential.${step}`;
        const s = object(cred[step], field);
        if (!s) continue;
        text(s.plain, `${field}.plain`);
        if (step === "held") checkHeld(s, field, missing, problems, warnings);
        if (step === "narrower") {
          const levels = object(s.levels, `${field}.levels`);
          if (levels) checkLevels(levels, `${field}.levels`, missing, problems, warnings);
        }
      }
    }
    if (!absent(block.profile)) {
      if (!isObj(block.profile)) wrong("connector.profile");
      else {
        const p = block.profile;
        for (const k of ["maker", "program_name", "offer"]) optionalText(p[k], `connector.profile.${k}`);
        if (!absent(p.logo)) {
          if (!isObj(p.logo)) wrong("connector.profile.logo");
          else if (!absent(p.logo.permission) && !oneOf(LOGO_PERMISSIONS, p.logo.permission))
            problems.push({ field: "connector.profile.logo.permission", code: "invalid_permission" });
        }
      }
    }
    if (!absent(block.custom_fields)) {
      if (!isObj(block.custom_fields)) wrong("connector.custom_fields");
      else checkCustomFields(block.custom_fields, problems);
    }
    optionalText(block.line, "connector.line");
    checkHoles(block, missing, problems);
    checkKeeper(block, warnings);
    if (!absent(block.kind_version) && !(Number.isInteger(block.kind_version) && (block.kind_version as number) >= 1)) wrong("connector.kind_version");
  }

  problems.push(...scan(AGREEMENT, agreementText));
  if (typeof input.readme_text === "string") problems.push(...scan(README, input.readme_text));
  for (const f of input.files ?? []) problems.push(...scan(f.path, f.text));

  return { connector: true, ready: missing.length === 0 && problems.length === 0, missing, problems, warnings, kind_version: kindVersionOf(fm), holes: holesOf(fm) };
}

function checkHeld(held: Obj, field: string, missing: string[], problems: Finding[], warnings: Finding[]): void {
  if (absent(held.kept_by)) { missing.push(`${field}.kept_by`); return; }
  if (!oneOf(KEPT_BY, held.kept_by)) { problems.push({ field: `${field}.kept_by`, code: "invalid_kept_by" }); return; }
  if (held.kept_by !== "own") return;
  warnings.push({ field: `${field}.kept_by`, code: "kept_outside_the_host" });
  if (absent(held.program)) missing.push(`${field}.program`);
  else if (!isText(held.program)) problems.push({ field: `${field}.program`, code: "invalid_type" });
  // Places: a list of words. One the check doesn't know reads as "can't tell", not as an error.
  if (absent(held.places)) missing.push(`${field}.places`);
  else if (!Array.isArray(held.places) || held.places.length === 0 || !held.places.every(isText))
    problems.push({ field: `${field}.places`, code: "invalid_type" });
  if (absent(held.told_by)) missing.push(`${field}.told_by`);
  else if (!isObj(held.told_by)) problems.push({ field: `${field}.told_by`, code: "invalid_type" });
  else if (absent(held.told_by.plain)) missing.push(`${field}.told_by.plain`);
  else if (!isText(held.told_by.plain)) problems.push({ field: `${field}.told_by.plain`, code: "invalid_type" });
}

/**
 * The three declarations' own shape: `get` and `run` are maps with a `mode`, `sign_in` is a list of maps,
 * each with an `id` of its own and a `mode`. Whether a mode can be used is `holesOf`'s to say, not a problem.
 */
function checkHoles(block: Obj, missing: string[], problems: Finding[]): void {
  const mode = (v: Obj, field: string): void => {
    if (absent(v.mode)) missing.push(`${field}.mode`);
    else if (!isText(v.mode)) problems.push({ field: `${field}.mode`, code: "invalid_type" });
  };
  for (const hole of ["get", "run"] as const) {
    if (absent(block[hole])) continue;
    if (isObj(block[hole])) mode(block[hole], `connector.${hole}`);
    else problems.push({ field: `connector.${hole}`, code: "invalid_type" });
  }
  if (absent(block.sign_in)) return;
  if (!Array.isArray(block.sign_in)) { problems.push({ field: "connector.sign_in", code: "invalid_type" }); return; }
  const seen = new Set<string>();
  block.sign_in.forEach((entry: unknown, i: number) => {
    const field = `connector.sign_in[${i}]`;
    if (!isObj(entry)) { problems.push({ field, code: "invalid_type" }); return; }
    if (absent(entry.id)) missing.push(`${field}.id`);
    else if (typeof entry.id !== "string" || !SIGN_IN_ID_PATTERN.test(entry.id) || seen.has(entry.id)) problems.push({ field: `${field}.id`, code: "invalid_sign_in_id" });
    else seen.add(entry.id);
    mode(entry, field);
  });
}

/** Who keeps what a sign-in ends with, by its mode. */
export const KEEPER_OF = { key: "host", own: "own", browser: "host" } as const;

/**
 * Where `sign_in` has entries, their modes say who keeps each one, and a host shows that. The one
 * `held.kept_by` in words can't speak for a mixed list, so only a keeper that no entry has is a warning.
 */
function checkKeeper(block: Obj, warnings: Finding[]): void {
  const cred = isObj(block.credential) ? block.credential : null;
  const said = cred && isObj(cred.held) ? cred.held.kept_by : undefined;
  if (!oneOf(KEPT_BY, said) || !Array.isArray(block.sign_in)) return;
  const keepers = block.sign_in.flatMap((e: unknown) => (isObj(e) && typeof e.mode === "string" && Object.hasOwn(KEEPER_OF, e.mode) ? [KEEPER_OF[e.mode as keyof typeof KEEPER_OF]] : []));
  if (keepers.length && !keepers.includes(said as "host" | "own")) warnings.push({ field: "connector.credential.held.kept_by", code: "kept_by_disagrees" });
}

/** What a host may say about where an own-kept token is: a known declared kind, or "can't tell". */
export function placeToSay(declaredPlaces: unknown, toldPlace: unknown): Place | "cant_tell" {
  return Array.isArray(declaredPlaces) && declaredPlaces.includes(toldPlace) && oneOf(KNOWN_PLACES, toldPlace)
    ? (toldPlace as Place)
    : "cant_tell";
}

function checkLevels(levels: Obj, field: string, missing: string[], problems: Finding[], warnings: Finding[]): void {
  if (absent(levels.default)) missing.push(`${field}.default`);
  else if (!oneOf(LEVELS, levels.default)) problems.push({ field: `${field}.default`, code: "invalid_default_level" });
  const by = levels.enforced_by;
  if (absent(by)) { missing.push(`${field}.enforced_by`); return; }
  if (!isObj(by)) { problems.push({ field: `${field}.enforced_by`, code: "invalid_type" }); return; }
  for (const level of LEVELS) {
    const here = `${field}.enforced_by.${level}`;
    const hold = by[level];
    if (!isObj(hold) || !oneOf(LEVEL_HOLDS, hold.held) || !isText(hold.by)) {
      problems.push({ field: here, code: "invalid_level" });
      continue;
    }
    if (hold.held === "partly") warnings.push({ field: here, code: "level_held_partly" });
    if (hold.held === "nothing") warnings.push({ field: here, code: "level_held_by_nothing" });
  }
}

function checkCustomFields(custom: Obj, problems: Finding[]): void {
  if (!absent(custom.values_live) && !isText(custom.values_live))
    problems.push({ field: "connector.custom_fields.values_live", code: "invalid_type" });
  if (absent(custom.fields)) return;
  if (!Array.isArray(custom.fields)) { problems.push({ field: "connector.custom_fields.fields", code: "invalid_type" }); return; }
  const secret = new RegExp(CUSTOM_FIELD_SECRET_PATTERN, "i");
  const seen = new Set<string>();
  custom.fields.forEach((f: unknown, i: number) => {
    const field = `connector.custom_fields.fields[${i}]`;
    const id = isObj(f) && typeof f.id === "string" ? f.id : null;
    if (id === null || !CUSTOM_FIELD_ID_PATTERN.test(id) || seen.has(id) || !isText((f as Obj).label))
      problems.push({ field, code: "invalid_custom_field" });
    if (id !== null) {
      if (secret.test(id)) problems.push({ field, code: "custom_field_secret" });
      seen.add(id);
    }
  });
}

// --- Pins -------------------------------------------------------------------

export function movesAlone(field: string): boolean {
  return MOVES_ALONE.some((p) => (p.endsWith("/") ? field.startsWith(p) : field === p || field.startsWith(`${p}.`)));
}

function flatten(value: unknown, prefix: string, out: Map<string, string>): void {
  if (isObj(value) && Object.keys(value).length > 0) {
    for (const [k, v] of Object.entries(value)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  } else out.set(prefix, JSON.stringify(value ?? null));
}

function fieldsOf(snapshot: ConnectorFiles): Map<string, string> {
  const out = new Map<string, string>();
  const text = snapshot.agreement_text ?? "";
  for (const [k, v] of Object.entries(parseFrontmatter(text) ?? {})) flatten(v, k, out);
  out.set(`${AGREEMENT}#body`, JSON.stringify(bodyOf(text)));
  if (typeof snapshot.readme_text === "string") {
    for (const [k, v] of Object.entries(parseFrontmatter(snapshot.readme_text) ?? {})) flatten(v, `${README}#${k}`, out);
    out.set(`${README}#body`, JSON.stringify(bodyOf(snapshot.readme_text)));
  }
  for (const f of snapshot.files ?? []) out.set(f.path, JSON.stringify(f.text));
  return out;
}

/** What changed between two pins, and whether moving the pin waits for the person's yes. Only the logo moves alone. */
export function compareConnectorPins(before: Snapshot, after: Snapshot): PinComparison {
  const isConnector = (s: Snapshot): boolean => {
    const fm = s.agreement_text ? parseFrontmatter(s.agreement_text) : null;
    return !!fm && isConnectorReference(fm.agreement);
  };
  const same_connector = isConnector(before) && isConnector(after) && before.pin.root_node_id === after.pin.root_node_id;
  const a = fieldsOf(before);
  const b = fieldsOf(after);
  const changed = [...new Set([...a.keys(), ...b.keys()])]
    .filter((f) => a.get(f) !== b.get(f))
    .sort()
    .map((field) => ({ field, needs_yes: !movesAlone(field) }));
  return { same_connector, changed, needs_yes: !same_connector || changed.some((c) => c.needs_yes) };
}

// --- The kind's version --------------------------------------------------------

/**
 * The version of the Connector kind this module reads. A connector says which version it was made
 * for in `connector.kind_version`; a newer one is reported, never refused, and a missing one is
 * reported as not said. Each change to the kind says how to move in `schema/connector.md`.
 */
export const KIND_VERSION = 1;

export interface KindVersion { said: number | null; reads: number; newer: boolean }

export function kindVersionOf(fm: Obj | null): KindVersion {
  const block = fm && isObj(fm.connector) ? fm.connector : null;
  const v = block?.kind_version;
  const said = Number.isInteger(v) && (v as number) >= 1 ? (v as number) : null;
  return { said, reads: KIND_VERSION, newer: said !== null && said > KIND_VERSION };
}

// --- What a host acts on: get, sign_in, run ---------------------------------------

/** The modes each declaration has. A mode with no reader in this module is "not usable here yet". */
export const GET_MODES = ["npm", "download", "found"] as const;
export const SIGN_IN_MODES = ["key", "own", "browser"] as const;
export const RUN_MODES = ["mcp_server", "cli", "model"] as const;
/** The modes this module reads; the others are named, and have no fields yet. */
export const MODES_READ = { get: ["npm"], sign_in: ["key", "own"], run: ["cli"] } as const;
/** The one `connector.run` mode a key goes to: a program the host starts itself. Beside any other, a key is "not usable here yet". */
export const KEY_GOES_TO = "mcp_server";
/** Settings of an `own` sign-in that are named and have no shape yet: an entry with one can't be used here yet. */
export const OWN_RESERVED = ["steps", "code", "terminal"] as const;
/** The programs `cli` may name in `credential_helper_for`. */
export const CREDENTIAL_HELPER_FOR = ["git"] as const;

/** A publisher's build identity for npm provenance: the repository by numeric ids, its workflow and ref. */
export interface PublisherPolicy { repository: string; owner_id: string | number; repository_id: string | number; workflow: string; ref: string }

/** `connector.get` with `mode: npm`: the program from its publisher's official npm package. */
export interface GetDeclaration {
  mode: "npm";
  package: string;
  publisher: PublisherPolicy;
  other_publishers?: Array<PublisherPolicy & { packages: string[] }>;
  /** The publisher's own lockfile, read at the commit its provenance names: pnpm's `pnpm-lock.yaml` or npm's `package-lock.json`. */
  lockfile: { path: string; importer: string; format?: "pnpm" | "npm" };
  cooldown_days?: number;
  /**
   * The program, under `node_modules/`, run by the host's own Node; and how a host checks a new copy
   * before switching to it: `version` (the default) runs it with `--version` and expects the version
   * back; `none` runs nothing, which a host labels. A check word a host doesn't know is treated as
   * `none`, labelled, so a newer check never makes a connector unusable.
   */
  run: { entry: string; check?: string };
}

/** One option a sign-in offers, by a single plain flag. */
export interface SignInOption { id: string; flag: string; label: string; default: boolean }

/**
 * One entry of `connector.sign_in` with `mode: key`: a key the person gives once and the host keeps. The
 * connector never holds one: it says what to ask for and which variable the program reads it from.
 */
export interface KeySignInDeclaration {
  id: string;
  mode: "key";
  /** What the person is asked for, by name. */
  label: string;
  /** The environment variable the program reads. A host sets it inside the program, never in what it starts with. */
  env: string;
  help?: string;
  /** Where a person gets one: an https address. */
  where_to_get?: string;
  /** A regular expression the whole key should match. One that doesn't is a label, never a refusal. */
  shape?: string;
}

/** One usable entry of `connector.sign_in`. */
export type SignInDeclaration = OwnSignInDeclaration | KeySignInDeclaration;

/** One entry of `connector.sign_in` with `mode: own`: the program's own login and logout. */
export interface OwnSignInDeclaration {
  /** This sign-in's name within the connector. */
  id: string;
  mode: "own";
  login: string[];
  logout?: string[];
  options: SignInOption[];
  /** The web hosts its sign-in page is on; an address on one of them may be offered as a link. */
  hosts: string[];
  /** Options declared that aren't one plain flag, by id: never offered. */
  skipped: string[];
}

/** `connector.run.status`: a command whose exit code and JSON answer say whether the program is signed in. */
export interface StatusDeclaration {
  argv: string[];
  /** The program's own typed answer for "not signed in": an exit code, and top-level JSON fields one of its streams holds. */
  not_connected?: { exit: number; json: Record<string, string | number | boolean | null> };
  /** A top-level string field of the connected answer that names who is signed in. */
  as?: string;
}

/** `connector.run` with `mode: cli`: a program an agent runs as a command. */
export interface RunDeclaration {
  mode: "cli";
  status?: StatusDeclaration;
  /** Another program that signs in through this one. Named here; no host acts on it yet. */
  credential_helper_for?: (typeof CREDENTIAL_HELPER_FOR)[number];
}

/** One plain argument: no path, no shell, no space. */
export const PLAIN_ARGUMENT = /^(--?)?[A-Za-z0-9][A-Za-z0-9._-]{0,63}(=[A-Za-z0-9._-]{1,64})?$/;
/** A sign-in's id, and an option's: a plain lowercase word. */
export const SIGN_IN_ID_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const PACKAGE_NAME = /^(@[a-z0-9._-]+\/)?[a-z0-9._-]+$/;
const GITHUB_REPOSITORY = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/;
const JSON_KEY = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const RUN_CHECK = /^[a-z][a-z0-9_]{0,31}$/;
/** The checks before switching to a new copy that this module names; any other plain word reads as `none`. */
export const RUN_CHECKS = ["version", "none"] as const;
/** An environment variable's name. */
export const ENV_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const HOST_NAME = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/;
const isArgv = (v: unknown, min: number): v is string[] =>
  Array.isArray(v) && v.length >= min && v.length <= 8 && v.every((a) => typeof a === "string" && PLAIN_ARGUMENT.test(a));
const isScalar = (v: unknown): boolean => v === null || ["string", "number", "boolean"].includes(typeof v);
const isPolicy = (p: unknown): p is PublisherPolicy => isObj(p) && typeof p.repository === "string" && GITHUB_REPOSITORY.test(p.repository)
  && ["string", "number"].includes(typeof p.owner_id) && /^\d+$/.test(String(p.owner_id))
  && ["string", "number"].includes(typeof p.repository_id) && /^\d+$/.test(String(p.repository_id))
  && isText(p.workflow) && isText(p.ref);

/** `connector.get`, typed, or null when it isn't a usable `npm` one. */
export function readGetDeclaration(v: unknown): GetDeclaration | null {
  if (!isObj(v) || v.mode !== "npm" || typeof v.package !== "string" || !PACKAGE_NAME.test(v.package) || !isPolicy(v.publisher)) return null;
  if (!absent(v.other_publishers) && !(Array.isArray(v.other_publishers)
    && v.other_publishers.every((o: unknown) => isPolicy(o) && Array.isArray((o as unknown as Obj).packages) && ((o as unknown as Obj).packages as unknown[]).every((p) => typeof p === "string")))) return null;
  const lock = v.lockfile;
  if (!isObj(lock) || !isText(lock.path) || typeof lock.importer !== "string" || !(absent(lock.format) || lock.format === "pnpm" || lock.format === "npm")) return null;
  if (String(lock.path).split("/").includes("..")) return null;
  if (!absent(v.cooldown_days) && !(Number.isInteger(v.cooldown_days) && (v.cooldown_days as number) >= 0)) return null;
  const run = v.run;
  if (!isObj(run) || typeof run.entry !== "string" || !/^node_modules\/.+/.test(run.entry) || run.entry.split("/").includes("..")) return null;
  if (!absent(run.check) && !(typeof run.check === "string" && RUN_CHECK.test(run.check))) return null;
  return v as unknown as GetDeclaration;
}

const isLine = (v: unknown, max: number): v is string => isText(v) && v.length <= max && !/\p{Cc}/u.test(v);
const isHttps = (v: unknown): v is string => {
  if (!isLine(v, 300)) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch { return false; }
};
/** A pattern that compiles on its own, so that wrapping it can't change what it means. */
const isPattern = (v: unknown): v is string => {
  if (!isLine(v, 200)) return false;
  try { new RegExp(v); return true; } catch { return false; }
};

function readKey(v: Obj, id: string): KeySignInDeclaration | null {
  if (!isLine(v.label, 80) || typeof v.env !== "string" || !ENV_NAME_PATTERN.test(v.env)) return null;
  if (!absent(v.help) && !isLine(v.help, 300)) return null;
  if (!absent(v.where_to_get) && !isHttps(v.where_to_get)) return null;
  if (!absent(v.shape) && !isPattern(v.shape)) return null;
  return {
    id, mode: "key", label: v.label, env: v.env,
    ...(absent(v.help) ? {} : { help: v.help as string }),
    ...(absent(v.where_to_get) ? {} : { where_to_get: v.where_to_get as string }),
    ...(absent(v.shape) ? {} : { shape: v.shape as string }),
  };
}

/**
 * One entry of `connector.sign_in`, typed; an own login's options that aren't one plain flag are skipped by
 * id. Null when it isn't a usable `key` or `own` one, and when it has a reserved setting this module can't
 * carry out. Whether a `key` has a program to go to is `holesOf`'s to say.
 */
export function readSignInDeclaration(v: unknown): SignInDeclaration | null {
  if (!isObj(v) || typeof v.id !== "string" || !SIGN_IN_ID_PATTERN.test(v.id)) return null;
  if (v.mode === "key") return readKey(v, v.id);
  if (v.mode !== "own" || !isArgv(v.login, 1)) return null;
  if (OWN_RESERVED.some((k) => !absent(v[k]))) return null;
  if (!absent(v.logout) && !isArgv(v.logout, 1)) return null;
  const options: SignInOption[] = [];
  const skipped: string[] = [];
  for (const o of Array.isArray(v.options) ? v.options.slice(0, 8) : []) {
    if (!isObj(o) || typeof o.id !== "string" || !SIGN_IN_ID_PATTERN.test(o.id)) continue;
    if (typeof o.flag === "string" && PLAIN_ARGUMENT.test(o.flag) && o.flag.startsWith("-") && typeof o.label === "string" && o.label.length <= 80) {
      options.push({ id: o.id, flag: o.flag, label: o.label, default: o.default === true });
    } else skipped.push(o.id);
  }
  const hosts = Array.isArray(v.hosts) ? v.hosts.filter((h): h is string => typeof h === "string" && HOST_NAME.test(h)).slice(0, 4) : [];
  return { id: v.id, mode: "own", login: v.login as string[], ...(isArgv(v.logout, 1) ? { logout: v.logout } : {}), options, hosts, skipped };
}

/** The usable entries of `connector.sign_in`, in order. Of two with one id, only the first is read. */
export function readSignInDeclarations(v: unknown): SignInDeclaration[] {
  const out: SignInDeclaration[] = [];
  const seen = new Set<unknown>();
  for (const entry of Array.isArray(v) ? v : []) {
    const id = isObj(entry) ? entry.id : undefined;
    const read = seen.has(id) ? null : readSignInDeclaration(entry);
    seen.add(id);
    if (read) out.push(read);
  }
  return out;
}

/** `connector.run.status`, typed, or null when it isn't one a host can run. */
export function readStatusDeclaration(v: unknown): StatusDeclaration | null {
  if (!isObj(v) || !isArgv(v.argv, 1)) return null;
  if (!absent(v.as) && !(typeof v.as === "string" && JSON_KEY.test(v.as))) return null;
  if (!absent(v.not_connected)) {
    const n = v.not_connected;
    if (!isObj(n) || !Number.isInteger(n.exit) || (n.exit as number) < 1 || (n.exit as number) > 255) return null;
    if (!isObj(n.json)) return null;
    const keys = Object.keys(n.json);
    if (keys.length < 1 || keys.length > 8 || !keys.every((k) => JSON_KEY.test(k) && isScalar((n.json as Obj)[k]))) return null;
  }
  const out: StatusDeclaration = { argv: v.argv as string[] };
  if (typeof v.as === "string") out.as = v.as;
  if (isObj(v.not_connected)) out.not_connected = { exit: v.not_connected.exit as number, json: v.not_connected.json as Record<string, string | number | boolean | null> };
  return out;
}

/** `connector.run`, typed, or null when it isn't a usable `cli` one. A `cli` with no `status` is usable: its state is never asked. */
export function readRunDeclaration(v: unknown): RunDeclaration | null {
  if (!isObj(v) || v.mode !== "cli") return null;
  const status = absent(v.status) ? undefined : readStatusDeclaration(v.status);
  if (status === null) return null;
  if (!absent(v.credential_helper_for) && !oneOf(CREDENTIAL_HELPER_FOR, v.credential_helper_for)) return null;
  return { mode: "cli", ...(status ? { status } : {}), ...(absent(v.credential_helper_for) ? {} : { credential_helper_for: v.credential_helper_for as "git" }) };
}

/** Why a declaration can't be used: its mode has no reader here yet, its mode isn't one the kind names, or its fields don't read. */
export type NotUsable = "not_here_yet" | "unknown_mode" | "not_as_declared";
export interface HoleReport {
  mode: string;
  usable: boolean;
  /** Only when it isn't usable. */
  why?: NotUsable;
  /** `sign_in`: the options never offered, by id. */
  skipped?: string[];
  /** Settings that are named and that nothing acts on yet; the declaration is usable without them. */
  not_yet?: string[];
}
export interface SignInReport extends HoleReport { id: string | null }
/** Each declaration present, with a mode; `sign_in` in the connector's order. */
export interface Holes { get?: HoleReport; sign_in?: SignInReport[]; run?: HoleReport }

function reportOf(mode: string, modes: readonly string[], read: readonly string[], usable: boolean): HoleReport {
  if (usable) return { mode, usable: true };
  return { mode, usable: false, why: !modes.includes(mode) ? "unknown_mode" : !read.includes(mode) ? "not_here_yet" : "not_as_declared" };
}

/** For each declaration a connector makes, whether a host can use it. One without a mode is `missing`, and not here. */
export function holesOf(fm: Obj | null): Holes {
  const block = fm && isObj(fm.connector) ? fm.connector : null;
  if (!block) return {};
  const out: Holes = {};
  const { get, run } = block;
  if (isObj(get) && isText(get.mode)) out.get = reportOf(get.mode, GET_MODES, MODES_READ.get, readGetDeclaration(get) !== null);
  if (Array.isArray(block.sign_in)) {
    const usable = new Map(readSignInDeclarations(block.sign_in).map((d) => [d.id, d]));
    const seen = new Set<unknown>();
    const entries: SignInReport[] = [];
    for (const entry of block.sign_in) {
      if (!isObj(entry)) continue;
      const first = !seen.has(entry.id);
      seen.add(entry.id);
      if (!isText(entry.mode)) continue;
      const id = typeof entry.id === "string" && SIGN_IN_ID_PATTERN.test(entry.id) ? entry.id : null;
      const read = id !== null && first ? usable.get(id) : undefined;
      const report = reportOf(entry.mode, SIGN_IN_MODES, MODES_READ.sign_in, read !== undefined);
      if (entry.mode === "own" && OWN_RESERVED.some((k) => !absent(entry[k]))) report.why = "not_here_yet";
      // A key goes only to a program the host starts itself, so it needs one.
      if (read?.mode === "key" && !(isObj(run) && run.mode === KEY_GOES_TO)) Object.assign(report, { usable: false, why: "not_here_yet" });
      entries.push({ id, ...report, ...(read?.mode === "own" && read.skipped.length ? { skipped: read.skipped } : {}) });
    }
    if (entries.length) out.sign_in = entries;
  }
  if (isObj(run) && isText(run.mode)) {
    const read = readRunDeclaration(run);
    out.run = { ...reportOf(run.mode, RUN_MODES, MODES_READ.run, read !== null), ...(read?.credential_helper_for ? { not_yet: ["credential_helper_for"] } : {}) };
  }
  return out;
}
