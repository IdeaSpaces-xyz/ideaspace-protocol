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

import { isMap, isScalar as isScalarNode, parseDocument, type Document, type Node, type Pair } from "yaml";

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

/**
 * The only fields that move a pin without a yes: the README's `image` and who allowed the logo. Each does so
 * only when its new value is one the page gives (a logo's plain file name, a word of `LOGO_PERMISSIONS`) or
 * is gone, so neither can carry other text to an agent. The file the README names moves with them. Any other
 * file under `_assets/` may be text a skill points to.
 */
export const MOVES_ALONE: readonly string[] = ["README.md#image", "connector.profile.logo.permission"];
export const LOGO_FILE_PATTERN = "^_assets/[A-Za-z0-9._-]{1,100}\\.(?:png|jpe?g|webp)$";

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
  /** For a connector: each key declared where this module reads, that it doesn't know, by path and never by value. */
  not_read?: string[];
}
export interface FileText { path: string; text: string }
export interface ConnectorFiles { agreement_text: string | null; readme_text?: string | null; files?: readonly FileText[] }
/** What a check reported beside a person's yes: enough to say later whether that yes still covers what a host can do. */
export type YesReport = Pick<Check, "holes" | "not_read">;
export interface YesCoverage { waits: string[] }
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
        if (step === "held") checkHeld(s, block, field, missing, problems, warnings);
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
    if (!absent(block.kind_version) && !(Number.isInteger(block.kind_version) && (block.kind_version as number) >= 1)) wrong("connector.kind_version");
  }

  problems.push(...scan(AGREEMENT, agreementText));
  if (typeof input.readme_text === "string") problems.push(...scan(README, input.readme_text));
  for (const f of input.files ?? []) problems.push(...scan(f.path, f.text));

  return { connector: true, ready: missing.length === 0 && problems.length === 0, missing, problems, warnings, kind_version: kindVersionOf(fm), holes: holesOf(fm), not_read: notRead(fm) };
}

/** Who keeps what a sign-in ends with, by its mode. */
export const KEEPER_OF = { key: "host", own: "own", browser: "host" } as const;

/**
 * Who keeps the sign-ins. An `own` entry's program does, usable here or not. A host keeps a `key` or `browser`
 * one only once that mode is usable here, so until then `kept_by` is what the builder says of today, and no
 * disagreement. It may be left out when `sign_in` has entries. The fields about the program that keeps one are
 * needed whenever one does, by an entry or by `kept_by`.
 */
function checkHeld(held: Obj, block: Obj, field: string, missing: string[], problems: Finding[], warnings: Finding[]): void {
  const entries: unknown[] = Array.isArray(block.sign_in) ? block.sign_in : [];
  const reports = holesOf({ connector: block }).sign_in ?? [];
  const keepers = reports.flatMap((r): Array<"host" | "own"> => (r.mode === "own" || (r.usable && Object.hasOwn(KEEPER_OF, r.mode)) ? [KEEPER_OF[r.mode as keyof typeof KEEPER_OF]] : []));
  const said = held.kept_by;
  if (absent(said)) { if (!entries.length) missing.push(`${field}.kept_by`); }
  else if (!oneOf(KEPT_BY, said)) problems.push({ field: `${field}.kept_by`, code: "invalid_kept_by" });
  else if (keepers.some((k) => k !== said)) warnings.push({ field: `${field}.kept_by`, code: "kept_by_disagrees" });
  if (!keepers.includes("own") && said !== "own") return;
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

type Path = readonly string[];
const PLAIN_KEY = /^[A-Za-z0-9_-]+$/;
/** A key path as text: `a.b`, and any key that isn't a plain word in brackets, so that two paths never read the same. */
const pathText = (path: Path): string => path.reduce((t, k) => (PLAIN_KEY.test(k) ? (t ? `${t}.${k}` : k) : `${t}[${JSON.stringify(k)}]`), "");

const isLogoFile = (v: unknown): v is string => typeof v === "string" && new RegExp(LOGO_FILE_PATTERN, "i").test(v);
/** Whether a changed field moves a pin with no yes, by its new value; `undefined` when it's gone. A file does only when it is the README's image (`compareConnectorPins`). */
export function movesAlone(field: string, now: unknown): boolean {
  if (!MOVES_ALONE.includes(field)) return false;
  return now === undefined || (field === "README.md#image" ? isLogoFile(now) : oneOf(LOGO_PERMISSIONS, now));
}

function flatten(value: unknown, path: Path, out: Array<{ path: Path; value: string }>): void {
  if (isObj(value) && Object.keys(value).length > 0) for (const [k, v] of Object.entries(value)) flatten(v, [...path, k], out);
  else out.push({ path, value: JSON.stringify(value ?? null) });
}

/** The text between the frontmatter's fences, and its document when it parses. */
function frontmatterOf(text: string): { raw: string; doc: Document | null } {
  const lines = text.split("\n");
  const end = lines[0]?.replace(/\r$/, "") === "---" ? lines.findIndex((l, i) => i > 0 && l.replace(/\r$/, "") === "---") : -1;
  if (end < 0) return { raw: "", doc: null };
  const raw = lines.slice(1, end).map((l) => l.replace(/\r$/, "")).join("\n");
  try {
    const doc = parseDocument(raw);
    return { raw, doc: doc.errors.length ? null : doc };
  } catch { return { raw, doc: null }; }
}

/** Where a changed path stands in one side's text: its value, or, when the other side lacks it, its key too. */
function spanOf(doc: Document, other: Document, path: Path): [number, number] | null {
  let depth = 1;
  while (depth < path.length && other.hasIn(path.slice(0, depth))) depth++;
  const at = path.slice(0, depth);
  const node = doc.getIn(at, true) as Node | undefined;
  if (!node?.range) return null;
  if (other.hasIn(at)) return [node.range[0], node.range[1]];
  const parent = at.length > 1 ? doc.getIn(at.slice(0, -1), true) : doc.contents;
  const pair = isMap(parent) ? parent.items.find((p: Pair) => (isScalarNode(p.key) ? String(p.key.value) : String(p.key)) === at[at.length - 1]) : undefined;
  const key = pair?.key as Node | undefined;
  return key?.range ? [key.range[0], node.range[1]] : null;
}

/** Whether two frontmatters differ in anything beyond the paths given: a comment, or a key written twice in another way. */
function differsBeyond(a: string, b: string, paths: readonly Path[]): boolean {
  const x = frontmatterOf(a), y = frontmatterOf(b);
  if (x.raw === y.raw) return false;
  if (!x.doc || !y.doc) return true;
  const rest = (side: { raw: string; doc: Document }, other: Document): string => {
    let text = side.raw;
    for (const path of paths) {
      const span = spanOf(side.doc, other, path);
      if (span) text = text.slice(0, span[0]) + text.slice(span[0], span[1]).replace(/[^\n]/g, "\0") + text.slice(span[1]);
    }
    return text.replaceAll("\0", "").split("\n").map((l) => l.trimEnd()).filter((l) => l.trim()).join("\n");
  };
  return rest({ raw: x.raw, doc: x.doc }, y.doc) !== rest({ raw: y.raw, doc: y.doc }, x.doc);
}

/** The image files a README names, as the only files that move alone. */
function logoFile(readme: string | null | undefined): string[] {
  const image = typeof readme === "string" ? parseFrontmatter(readme)?.image : undefined;
  return isLogoFile(image) ? [image] : [];
}

/** One Markdown file's changes: each frontmatter key by its path, anything else in that text, and the body. */
function compareDocument(before: string, after: string, prefix: string, name: string): string[] {
  const read = (text: string) => {
    const out: Array<{ path: Path; value: string }> = [];
    for (const [k, v] of Object.entries(parseFrontmatter(text) ?? {})) flatten(v, [k], out);
    return new Map(out.map((f) => [JSON.stringify(f.path), f]));
  };
  const a = read(before), b = read(after);
  const changed = [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k)?.value !== b.get(k)?.value).map((k) => (a.get(k) ?? b.get(k))!.path);
  const fields = changed.map((p) => `${prefix}${pathText(p)}`);
  if (differsBeyond(before, after, changed)) fields.push(`${name}#text`);
  if (bodyOf(before) !== bodyOf(after)) fields.push(`${name}#body`);
  // Never nothing for text that isn't the same, whatever the difference is.
  if (!fields.length && before !== after) fields.push(`${name}#text`);
  return fields;
}

/** What changed between two pins, and whether moving the pin waits for the person's yes. Only the logo moves alone. */
export function compareConnectorPins(before: Snapshot, after: Snapshot): PinComparison {
  const isConnector = (s: Snapshot): boolean => {
    const fm = s.agreement_text ? parseFrontmatter(s.agreement_text) : null;
    return !!fm && isConnectorReference(fm.agreement);
  };
  const same_connector = isConnector(before) && isConnector(after) && before.pin.root_node_id === after.pin.root_node_id;
  const logos = [...logoFile(before.readme_text), ...logoFile(after.readme_text)];
  const valueNow = (field: string): unknown => {
    if (field === "README.md#image") return parseFrontmatter(after.readme_text ?? "")?.image;
    const at = (v: unknown, k: string): unknown => (isObj(v) ? v[k] : undefined);
    return ["connector", "profile", "logo", "permission"].reduce(at, parseFrontmatter(after.agreement_text ?? ""));
  };
  const changed: Change[] = [
    ...compareDocument(before.agreement_text ?? "", after.agreement_text ?? "", "", AGREEMENT),
    ...compareDocument(before.readme_text ?? "", after.readme_text ?? "", `${README}#`, README),
  ].map((field) => ({ field, needs_yes: !movesAlone(field, valueNow(field)) }));
  if ((typeof before.readme_text === "string") !== (typeof after.readme_text === "string") && !changed.some((c) => c.field.startsWith(README))) changed.push({ field: README, needs_yes: true });
  // Files are compared as files: one named like a field never stands in for it.
  const files = (s: Snapshot) => new Map((s.files ?? []).map((f) => [f.path, f.text]));
  const a = files(before), b = files(after);
  for (const path of new Set([...a.keys(), ...b.keys()])) if (a.get(path) !== b.get(path)) changed.push({ field: path, needs_yes: !logos.includes(path) });
  changed.sort((x, y) => (x.field < y.field ? -1 : x.field > y.field ? 1 : 0));
  return { same_connector, changed, needs_yes: !same_connector || changed.some((c) => c.needs_yes) };
}

/**
 * What waits for a new yes though no file changed, because a host can act on more of the same files than it
 * could when the person said yes. `kept` is what the check reported then, `now` what it reports today. A yes
 * with no report kept covers none of the three declarations. What a host can no longer use isn't here: that
 * is said, not asked.
 */
export function yesCovers(kept: YesReport | null | undefined, now: YesReport): YesCoverage {
  const whole = kept && isObj(kept.holes) && Array.isArray(kept.not_read) ? kept : null;
  const waits: string[] = [];
  const hole = (name: string, was: (HoleReport & { id?: string | null }) | undefined, is: HoleReport | undefined): void => {
    if (!is?.usable) return;
    if (!was?.usable || was.mode !== is.mode) { waits.push(name); return; }
    for (const s of was.not_yet ?? []) if (!is.not_yet?.includes(s)) waits.push(`${name}.${s}`);
    for (const o of was.skipped ?? []) if (!is.skipped?.includes(o)) waits.push(`${name}.options.${o}`);
  };
  hole("connector.get", whole?.holes?.get, now.holes?.get);
  const seen = new Set<string>();
  for (const is of now.holes?.sign_in ?? []) {
    if (is.id === null || seen.has(is.id)) continue;
    seen.add(is.id);
    hole(`connector.sign_in.${is.id}`, whole?.holes?.sign_in?.find((w) => w.id === is.id), is);
  }
  hole("connector.run", whole?.holes?.run, now.holes?.run);
  // A key the check didn't know then and reads now.
  for (const path of whole?.not_read ?? []) if (!now.not_read?.includes(path)) waits.push(path);
  return { waits };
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
export const MODES_READ = { get: ["npm"], sign_in: ["key", "own"], run: ["mcp_server", "cli"] } as const;
/** The one `connector.run` mode a key goes to: a program the host starts itself. Without a usable one, a key "needs another". */
export const KEY_GOES_TO = "mcp_server";
/** Settings of an `own` sign-in that are named and have no shape yet: an entry with one can't be used here yet. */
export const OWN_RESERVED = ["steps", "code", "terminal"] as const;
/** The same for an `mcp_server`: `url`, for a server its service runs rather than the host. */
export const MCP_SERVER_RESERVED = ["url"] as const;
/** The programs `cli` may name in `credential_helper_for`. */
export const CREDENTIAL_HELPER_FOR = ["git"] as const;

/** A publisher's build identity for npm provenance: the repository by numeric ids, its workflow and ref. `ref` is one ref, or `refs/tags/<start>*` (`buildRefMatches`). */
export interface PublisherPolicy { repository: string; owner_id: string | number; repository_id: string | number; workflow: string; ref: string }

/** A `ref` that stands for any release tag: `refs/tags/`, a fixed start or none, and one `*` at its end. */
export const TAG_REF_PATTERN = /^refs\/tags\/[^*]*\*$/;

/**
 * Whether a build made from `ref` is one a publisher's declared `ref` covers. Without a `*`, only that very ref. With
 * one, a tag with that start which ends in the version being installed, the whole of it: `v11.2.3` isn't `1.2.3`.
 */
export function buildRefMatches(declared: string, ref: string, version: string): boolean {
  if (!declared.includes("*")) return ref === declared;
  if (!TAG_REF_PATTERN.test(declared) || !version || !ref.startsWith(declared.slice(0, -1)) || !ref.endsWith(version)) return false;
  const tag = ref.slice("refs/tags/".length);
  return ref.startsWith("refs/tags/") && tag.length >= version.length && !/[0-9.]$/.test(tag.slice(0, -version.length));
}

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
  /** An ECMAScript regular expression, with no flags, the whole key should match. One that doesn't is a label, never a refusal. */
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

/** One usable `connector.run`. */
export type RunDeclaration = CliRunDeclaration | McpServerRunDeclaration;

/** `connector.run` with `mode: mcp_server`: the program `get` names, started by the host, which speaks the Model Context Protocol on its standard input and output. */
export interface McpServerRunDeclaration {
  mode: "mcp_server";
  /** What it is started with. */
  args: string[];
}

/** `connector.run` with `mode: cli`: a program an agent runs as a command. */
export interface CliRunDeclaration {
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
const GITHUB_REPOSITORY = /^https:\/\/github\.com\/(?!\.{1,2}\/)[\w.-]+\/(?!\.{1,2}$)[\w.-]+$/;
/** A path of plain names below a folder: nothing that is, or decodes to, a step up or another separator. */
const isPlainPath = (v: unknown): v is string => typeof v === "string" && v.length <= 300 && v.split("/").every((p) => /^[A-Za-z0-9@._+-]+$/.test(p) && p !== "." && p !== "..");
/** A field named like a secret would show one. */
const isSecretName = (name: string): boolean => new RegExp(CUSTOM_FIELD_SECRET_PATTERN, "i").test(name) || SECRET_KEYS.includes(name.toLowerCase());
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
  && isText(p.workflow) && isText(p.ref) && (!p.ref.includes("*") || TAG_REF_PATTERN.test(p.ref));

/** `connector.get`, typed, or null when it isn't a usable `npm` one. */
export function readGetDeclaration(v: unknown): GetDeclaration | null {
  if (!isObj(v) || v.mode !== "npm" || typeof v.package !== "string" || !PACKAGE_NAME.test(v.package) || !isPolicy(v.publisher)) return null;
  if (!absent(v.other_publishers) && !(Array.isArray(v.other_publishers)
    && v.other_publishers.every((o: unknown) => isPolicy(o) && Array.isArray((o as unknown as Obj).packages) && ((o as unknown as Obj).packages as unknown[]).every((p) => typeof p === "string")))) return null;
  const lock = v.lockfile;
  if (!isObj(lock) || !isPlainPath(lock.path) || typeof lock.importer !== "string" || !(absent(lock.format) || lock.format === "pnpm" || lock.format === "npm")) return null;
  if (!absent(v.cooldown_days) && !(Number.isInteger(v.cooldown_days) && (v.cooldown_days as number) >= 0)) return null;
  const run = v.run;
  if (!isObj(run) || typeof run.entry !== "string" || !/^node_modules\/.+/.test(run.entry) || !isPlainPath(run.entry)) return null;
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
  if (!absent(v.as) && !(typeof v.as === "string" && JSON_KEY.test(v.as) && !isSecretName(v.as))) return null;
  if (!absent(v.not_connected)) {
    const n = v.not_connected;
    if (!isObj(n) || !Number.isInteger(n.exit) || (n.exit as number) < 0 || (n.exit as number) > 255) return null;
    if (!isObj(n.json)) return null;
    const keys = Object.keys(n.json);
    if (keys.length < 1 || keys.length > 8 || !keys.every((k) => JSON_KEY.test(k) && isScalar((n.json as Obj)[k]))) return null;
  }
  const out: StatusDeclaration = { argv: v.argv as string[] };
  if (typeof v.as === "string") out.as = v.as;
  if (isObj(v.not_connected)) out.not_connected = { exit: v.not_connected.exit as number, json: v.not_connected.json as Record<string, string | number | boolean | null> };
  return out;
}

/** `connector.run`, typed, or null when it isn't a usable `mcp_server` or `cli` one. A `cli` with no `status` is usable: its state is never asked. */
export function readRunDeclaration(v: unknown): RunDeclaration | null {
  if (!isObj(v)) return null;
  if (v.mode === "mcp_server") {
    if (MCP_SERVER_RESERVED.some((k) => !absent(v[k])) || !(absent(v.args) || isArgv(v.args, 1))) return null;
    return { mode: "mcp_server", args: absent(v.args) ? [] : (v.args as string[]) };
  }
  if (v.mode !== "cli") return null;
  const status = absent(v.status) ? undefined : readStatusDeclaration(v.status);
  if (status === null) return null;
  if (!absent(v.credential_helper_for) && !oneOf(CREDENTIAL_HELPER_FOR, v.credential_helper_for)) return null;
  return { mode: "cli", ...(status ? { status } : {}), ...(absent(v.credential_helper_for) ? {} : { credential_helper_for: v.credential_helper_for as "git" }) };
}

/** Why a declaration can't be used: its mode has no reader here yet, its mode isn't one the kind names, its fields don't read, or another declaration it needs isn't there or can't be used. */
export type NotUsable = "not_here_yet" | "unknown_mode" | "not_as_declared" | "needs_another";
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
  if (isObj(get) && isText(get.mode)) {
    const read = readGetDeclaration(get);
    // A check this module doesn't name reads as `none`, so a host that knows it would do more: it is named.
    const unknown = read?.run.check !== undefined && !oneOf(RUN_CHECKS, read.run.check);
    out.get = { ...reportOf(get.mode, GET_MODES, MODES_READ.get, read !== null), ...(unknown ? { not_yet: ["run.check"] } : {}) };
  }
  if (isObj(run) && isText(run.mode)) {
    const read = readRunDeclaration(run);
    out.run = { ...reportOf(run.mode, RUN_MODES, MODES_READ.run, read !== null), ...(read?.mode === "cli" && read.credential_helper_for ? { not_yet: ["credential_helper_for"] } : {}) };
    if (run.mode === "mcp_server" && MCP_SERVER_RESERVED.some((k) => !absent(run[k]))) out.run.why = "not_here_yet";
    // A server the host starts is the program `get` names.
    if (read?.mode === "mcp_server" && !out.get?.usable) out.run = { mode: run.mode, usable: false, why: "needs_another" };
  }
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
      // A key goes only to a program the host starts itself, so it needs one that can be started.
      if (read?.mode === "key" && !(out.run?.usable && out.run.mode === KEY_GOES_TO)) Object.assign(report, { usable: false, why: "needs_another" });
      entries.push({ id, ...report, ...(read?.mode === "own" && read.skipped.length ? { skipped: read.skipped } : {}) });
    }
    if (entries.length) out.sign_in = entries;
  }
  return out;
}

// --- What a connector declares and this module doesn't read ------------------------

/** The keys read under `connector`; `null` is read whole, a map says what is read inside, `[]` a list of maps. */
type Known = null | { [key: string]: Known } | [{ [key: string]: Known }];
const POLICY: { [key: string]: Known } = { repository: null, owner_id: null, repository_id: null, workflow: null, ref: null };
const MODE: { [key: string]: Known } = { mode: null };
const KNOWN_GET: Record<string, { [key: string]: Known }> = {
  npm: { package: null, publisher: POLICY, other_publishers: [{ ...POLICY, packages: null }], lockfile: { path: null, importer: null, format: null }, cooldown_days: null, run: { entry: null, check: null } },
};
const KNOWN_SIGN_IN: Record<string, { [key: string]: Known }> = {
  key: { label: null, env: null, help: null, where_to_get: null, shape: null },
  own: { login: null, logout: null, options: [{ id: null, flag: null, label: null, default: null }], hosts: null, ...Object.fromEntries(OWN_RESERVED.map((k) => [k, null])) },
};
const KNOWN_RUN: Record<string, { [key: string]: Known }> = {
  mcp_server: { args: null, ...Object.fromEntries(MCP_SERVER_RESERVED.map((k) => [k, null])) },
  cli: { status: { argv: null, not_connected: { exit: null, json: null }, as: null }, credential_helper_for: null },
};
const KNOWN_BLOCK: { [key: string]: Known } = { kind_version: null, credential: null, profile: null, custom_fields: null, line: null, get: null, sign_in: null, run: null };

/**
 * Keys a connector declares under `connector`, or inside `get`, `sign_in` and `run`, that this module doesn't
 * know, and a `hole` in a credential step. A builder's typo reads like this, and so does a field a later host
 * acts on. By path, in the connector's order, and never with a value. All of them: `yesCovers` sees a key that is
 * read later only when it was named here. The bound on a file's size bounds the list.
 */
export function notRead(fm: Obj | null): string[] {
  const block = fm && isObj(fm.connector) ? fm.connector : null;
  if (!block) return [];
  const out: string[] = [];
  const walk = (v: unknown, known: Known, at: string): void => {
    if (known === null) return;
    if (Array.isArray(known)) { if (Array.isArray(v)) v.forEach((x, i) => walk(x, known[0], `${at}[${i}]`)); return; }
    if (!isObj(v)) return;
    for (const [k, x] of Object.entries(v)) {
      const here = PLAIN_KEY.test(k) ? `${at}.${k}` : `${at}[${JSON.stringify(k)}]`;
      if (Object.hasOwn(known, k)) walk(x, known[k]!, here);
      else out.push(here);
    }
  };
  const inside = (v: unknown, modes: Record<string, { [key: string]: Known }>, at: string, also: { [key: string]: Known } = {}): void => {
    const mode = isObj(v) && typeof v.mode === "string" && Object.hasOwn(modes, v.mode) ? modes[v.mode]! : {};
    walk(v, { ...MODE, ...also, ...mode }, at);
  };
  walk(block, KNOWN_BLOCK, "connector");
  if (isObj(block.credential)) for (const step of CREDENTIAL_STEPS) { const s = block.credential[step]; if (isObj(s) && Object.hasOwn(s, "hole")) out.push(`connector.credential.${step}.hole`); }
  inside(block.get, KNOWN_GET, "connector.get");
  if (Array.isArray(block.sign_in)) block.sign_in.forEach((e: unknown, i: number) => inside(e, KNOWN_SIGN_IN, `connector.sign_in[${i}]`, { id: null }));
  inside(block.run, KNOWN_RUN, "connector.run");
  return out;
}
