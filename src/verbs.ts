// The four verbs — the pure, language-neutral shape of schema/verbs.md, for any remote.
//
// `validateVerbRequest` checks one request against its verb's and kind's fields, with the host's
// knowledge supplied as context. `checkVerbAnswer` checks one answer: `said` first, the facts under
// the closed field set, a refusal carrying `reason_code` and a `next` that is a verb call, and no
// credential anywhere. `renderVerbAnswer` is the one render. What a host adds for its own remote
// (its address forms, list starts, verbs of its own, fields and checks) comes in as a `VerbProfile`;
// this file knows no remote and no verb but these four. Nothing here touches the filesystem, Git,
// or a network.

import type { PathRevision } from "./local-effects.js";

export const VERBS = ["map", "look", "write", "post"] as const;
export type Verb = (typeof VERBS)[number];

/** How each route spells a verb under a host's namespace. `<namespace>` and `<verb>` are replaced. */
export const VERB_ROUTES = {
  cli: "<namespace> <verb>",
  mcp: "mcp__<namespace>__<verb>",
  flat: "<namespace>_<verb>",
} as const;
export type VerbRoute = keyof typeof VERB_ROUTES;

/** A verb as a route spells it, under the host's own namespace. */
export function spellVerb(route: VerbRoute, verb: Verb, namespace: string): string {
  return VERB_ROUTES[route].replace("<namespace>", namespace).replace("<verb>", verb);
}

export const DEPTHS = ["name", "summary", "surface", "children", "full"] as const;

/** What `post` does: it changes what is there, and never who can read it. */
export const POST_REQUESTS = ["entry", "start_thread"] as const;
export type PostRequest = (typeof POST_REQUESTS)[number];

export const MAP_REQUESTS = ["read", "create", "add", "remove"] as const;
export type MapRequest = (typeof MAP_REQUESTS)[number];

/** The closed set of fact fields, in render order. An answer carries no field outside it. */
export const FACT_FIELDS = [
  "outcome",
  "path",
  "saved",
  "history",
  "shared",
  "change",
  "post",
  "item",
  "address",
  "counts",
  "pin",
  "now",
  "cursor",
  "look",
  "map",
  "list",
  "access",
  "page",
  "warnings",
  "reason_code",
  "next",
] as const;
export type FactField = (typeof FACT_FIELDS)[number];

export const OUTCOMES = ["ok", "partial", "pending", "refused"] as const;

/**
 * How a reader takes an outcome. An outcome it doesn't know reads as `pending`: it doesn't send
 * again, and it looks at the item or asks the person (schema/verbs.md, An act that waits).
 */
export function readOutcome(value: unknown): VerbOutcome {
  return typeof value === "string" && (OUTCOMES as readonly string[]).includes(value) ? (value as VerbOutcome) : "pending";
}
export type VerbOutcome = (typeof OUTCOMES)[number];

/** The refusal codes this page names. local-effects codes are also valid in `reason_code`. */
export const VERB_REASON_CODES = [
  "unknown_verb",
  "retired_name",
  "missing_field",
  "unexpected_field",
  "invalid_field",
  "unknown_request",
  "out_of_reach",
  "local_only",
  "keeps_time",
  "changed_since_read",
  "no_identity",
  "no_lists",
  "not_signed_in",
  "not_here",
  "not_known",
  "host_error",
  "cursor_expired",
] as const;
export type VerbReasonCode = (typeof VERB_REASON_CODES)[number];

/** What a list item can be. A kind outside this set is `list_invalid`. */
export const LIST_KINDS = ["space", "org", "repo", "folder", "note", "thread", "person"] as const;
export type ListKind = (typeof LIST_KINDS)[number];

/** The fields a list item may carry in the core; a host's profile may add its own (schema/verbs.md, Lists). */
export const LIST_ITEM_FIELDS = ["address", "kind", "level", "who", "time", "name", "by_others"] as const;

/** What a `look` at something on a remote reads: the same rungs as here, and a Thread and a post. */
export const HOSTED_LOOK_KINDS = ["directory", "markdown", "thread", "post"] as const;
export type HostedLookKind = (typeof HOSTED_LOOK_KINDS)[number];
/** The longest a listed name may be, after control characters and line breaks are removed. */
export const LIST_NAME_MAX = 120;

/** Field sets per verb. `post` and `map` refine them per `request`. */
const VERB_FIELDS: Record<Verb, { required: string[]; optional: string[] }> = {
  map: { required: ["start"], optional: ["request", "depth", "kind", "query", "since", "name", "summary", "member", "member_index", "if_match"] },
  look: { required: ["target"], optional: ["depth", "agreement", "limit", "order", "since", "post"] },
  post: { required: [], optional: ["target", "request"] },
  write: { required: [], optional: ["target", "body", "edits", "frontmatter", "history", "message", "as_read"] },
};

const POST_FIELDS: Record<PostRequest, { required: string[]; optional: string[] }> = {
  entry: {
    required: ["target", "body"],
    optional: ["reply_to", "kind", "mark", "supersedes", "to", "name", "summary", "map", "tags", "parent", "about", "closed"],
  },
  start_thread: { required: ["name"], optional: ["target", "summary", "body", "parent", "about", "map"] },
};

const MAP_FIELDS: Record<MapRequest, { required: string[]; optional: string[] }> = {
  read: { required: ["start"], optional: ["depth", "kind", "query", "since"] },
  create: { required: ["start", "name"], optional: ["summary"] },
  add: { required: ["start", "member"], optional: ["if_match"] },
  remove: { required: ["start", "member_index"], optional: ["if_match"] },
};

const ENTRY_KINDS = new Set(["post", "reframe", "correction", "mark"]);

export interface VerbEntry {
  /** Portable path of a file that is an entry in a folder that keeps time. */
  path: string;
  id: string;
  /** Portable path of the folder, the `target` of the correcting `post`. */
  folder: string;
}

export interface VerbContext {
  /** Old names that still answer as their verb. */
  aliases?: Record<string, string>;
  /** Old names that answer `retired_name` and point at their verb. */
  retired?: Record<string, string>;
  /** Who is calling. Absent reads as `agent`: the check fails closed. */
  caller?: "person" | "agent";
  /**
   * `map` starts the host lists its remote from, as data (a profile may also say so in code). A start
   * here is a list: read only with the person, never reach. Absent reads as none.
   */
  list_starts?: string[];
  /**
   * Text this answer must not say back as written: an unknown request or tool name the agent typed
   * (never said back), and a value a guard refused (said back only quoted and cut to 60 characters).
   */
  unwritten?: string[];
  /** Read by a host's profile, never by the core. */
  [host_field: string]: unknown;
  /** Remote addresses this conversation may name. Absent reads as none: a missing reach never widens it. */
  reach?: string[];
  /** Files known to be entries. */
  entries?: VerbEntry[];
  /** Words `said` never contains; whole words, case-insensitive. */
  forbidden_words?: string[];
  /** Strings the host holds that must never reach the model: live credentials, a canary in tests. */
  secrets?: string[];
  /**
   * Whether this conversation may see lists: true only in a conversation with the person. Absent
   * reads as false: a listener or a launched child.
   */
  lists?: boolean;
  /**
   * What lists returned in this conversation: addresses and handles. The host's record, consulted
   * by nothing here: seeing is not reaching, and a listed name is not one the person said.
   */
  listed?: string[];
}

export type VerbRequest = { verb: string } & Record<string, unknown>;

/** The fields one request kind takes. */
export interface VerbFields {
  required: string[];
  optional: string[];
}

/** Where a host's profile may refuse a core request, in the order the core checks it. */
export type VerbCheckPoint =
  | "map_list"        // a list start, after its fields, before `no_lists`
  | "look"            // after reach
  | "post_entry"      // before reach
  | "post_start_thread";

/** A verb a host adds: it validates its own requests, under the core's guards on every answer. */
export type HostVerb = (request: VerbCall, context: VerbContext) => VerbRequestCheck;

/**
 * What a host adds for its own remote. The core knows no remote and no verb beyond its four: every
 * name, form and rule here is the host's, and the core consults them only where this interface says.
 */
export interface VerbProfile {
  /** The host's name for itself, in messages. */
  name: string;
  /** Address forms of the host's remote, beyond `https://` and `repo:n_…`. */
  isRemoteAddress?(value: string): boolean;
  /** `map` starts the host lists its remote from, beyond `context.list_starts`. */
  isListStart?(start: string): boolean;
  /** Verbs the host adds, by name, each validating its own requests. */
  verbs?: Readonly<Record<string, HostVerb>>;
  /**
   * The call that has a request a core verb doesn't (`post` asked for something that is another
   * verb's), or null. The core names no verb of its own for it.
   */
  callFor?(request: string): VerbCall | null;
  /** The call that decides who can read, for the core's refusal of people on `post`; absent, `next` is null. */
  whoCanRead?: VerbCall;
  /** Fact fields the host adds. */
  factFields?: readonly string[];
  /** Refusal codes the host adds. */
  reasonCodes?: readonly string[];
  /** List item fields the host adds. */
  listItemFields?: readonly string[];
  /** `access` keys, and access row keys, the host adds. */
  accessFields?: readonly string[];
  accessRowFields?: readonly string[];
  /** The host's own refusal at one of the core's points; null when it has none. */
  check?(point: VerbCheckPoint, verb: Verb, kind: string, request: Record<string, unknown>, context: VerbContext): VerbRequestCheck | null;
  /** The host's own answer checks, after the core's and before guard 2's. */
  checkAnswer?(answer: Record<string, unknown>, facts: Record<string, unknown>, context: VerbContext): VerbAnswerProblem[];
}

export interface VerbCall {
  /** One of the four verbs, or one a host's profile adds. */
  verb: string;
  [field: string]: unknown;
}

export type VerbRequestCheck =
  | { status: "valid"; verb: string; request: VerbCall }
  | { status: "refused"; reason_code: VerbReasonCode | (string & {}); field?: string; next: VerbCall | null };

/** A remote address any host has: an `https://` link, or a root's own id. A profile adds its remote's forms. */
const REMOTE_ADDRESS = /^(repo:n_[0-9a-f]+|https:\/\/[^\s]+)$/i;
/**
 * An address shaped `<type>:<id>` (two or more letters, a colon, then no slash or space) is never read
 * as a local path: it is a remote address of some host, and reach decides it. A drive letter is one.
 */
const TYPED_ADDRESS = /^[a-z][a-z0-9_-]+:[^\s/\\][^\s]*$/i;
/** The host's cursor: one token it minted, no whitespace, at most 256 characters. Never a sentence. */
const CURSOR = /^[^\s\p{Cc}\p{Cf}\p{Zl}\p{Zp}]{1,256}$/u;
/** A level as a host names it: one word, letters, `_` or `-`, never a sentence. Shape only: the host decides which words exist. */
const LEVEL = /^[a-z][a-z_-]{0,31}$/i;
/** An ISO instant, as time.md spells one. Shape only: `2026-13-45T…` passes here; calendar validity is the writer's. */
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;
/** A handle: `@`, then 1 to 39 letters, digits, `_` or `-`. An email or a display name is not one. */
const HANDLE = /^@[A-Za-z0-9][A-Za-z0-9_-]{0,38}$/;
const HOSTNAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/i;
const CONTROL_OR_BREAK = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
const HTTPS = /^https:\/\/[^\s]+$/i;
const COUNT_NAME = /^[a-z][a-z0-9_]*$/;

/** A remote address, as schema/verbs.md tells it from a local path or a Map address: the core's forms, and the profile's. */
export function isRemoteAddress(target: unknown, profile?: VerbProfile): target is string {
  if (typeof target !== "string") return false;
  const value = target.trim();
  return REMOTE_ADDRESS.test(value) || TYPED_ADDRESS.test(value) || profile?.isRemoteAddress?.(value) === true;
}

/** A `map` start the host lists its remote from: `context.list_starts`, or the profile's. */
export function isListStart(start: unknown, context: VerbContext = {}, profile?: VerbProfile): start is string {
  if (typeof start !== "string") return false;
  const value = start.trim();
  return (context.list_starts ?? []).includes(value) || profile?.isListStart?.(value) === true;
}

/** A handle the model may see, by shape alone. */
export function isHandle(value: unknown): value is string {
  return typeof value === "string" && HANDLE.test(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.length > 0 && value.every(isNonEmptyString);
}

function refuse(reason_code: VerbReasonCode, next: VerbCall | null, field?: string): VerbRequestCheck {
  return field === undefined ? { status: "refused", reason_code, next } : { status: "refused", reason_code, field, next };
}

/** Resolve a name to its verb through the host's catalog. */
export function resolveVerbName(
  name: unknown,
  context: VerbContext = {},
  profile?: VerbProfile,
): { kind: "verb"; verb: string; alias?: string } | { kind: "retired"; verb: string } | { kind: "unknown" } {
  if (!isNonEmptyString(name)) return { kind: "unknown" };
  const known = [...VERBS, ...Object.keys(profile?.verbs ?? {})];
  const trimmed = name.trim();
  if (known.includes(trimmed)) return { kind: "verb", verb: trimmed };
  const alias = context.aliases?.[trimmed];
  if (alias && known.includes(alias)) return { kind: "verb", verb: alias, alias: trimmed };
  const retired = context.retired?.[trimmed];
  if (retired && known.includes(retired)) return { kind: "retired", verb: retired };
  return { kind: "unknown" };
}

function checkFields(
  verb: Verb,
  request: Record<string, unknown>,
  fields: { required: string[]; optional: string[] },
  exempt: string[],
): VerbRequestCheck | null {
  for (const field of fields.required) {
    if (request[field] === undefined) return refuse("missing_field", { verb }, field);
  }
  const allowed = new Set([...fields.required, ...fields.optional, ...exempt]);
  for (const field of Object.keys(request)) {
    if (!allowed.has(field)) return refuse("unexpected_field", { verb }, field);
  }
  return null;
}

/** A service address is in reach only when the host listed it; a missing list is an empty one. */
function inReach(address: string, context: VerbContext): boolean {
  return (context.reach ?? []).includes(address.trim());
}

/**
 * Validate one verb request against schema/verbs.md. Pure: the host supplies what it knows about
 * aliases, the caller, the person's words, reach and entries through `context`, and what it adds
 * for its own remote through `profile`.
 */
export function validateVerbRequest(input: unknown, context: VerbContext = {}, profile?: VerbProfile): VerbRequestCheck {
  if (!isRecord(input)) return refuse("invalid_field", null, "request");
  const resolved = resolveVerbName(input.verb, context, profile);
  if (resolved.kind === "unknown") return refuse("unknown_verb", null, "verb");
  if (resolved.kind === "retired") return refuse("retired_name", { verb: resolved.verb }, "verb");
  // A verb the host adds validates its own requests; the core knows none of its rules.
  const hostVerb = profile?.verbs?.[resolved.verb];
  if (hostVerb && !(VERBS as readonly string[]).includes(resolved.verb)) {
    const { verb: _hostName, ...hostRest } = input;
    if (hostRest.depth !== undefined && !(DEPTHS as readonly string[]).includes(hostRest.depth as string)) return refuse("invalid_field", { verb: resolved.verb }, "depth");
    return hostVerb({ verb: resolved.verb, ...hostRest }, context);
  }
  const verb = resolved.verb as Verb;
  const { verb: _name, ...rest } = input;
  const request: VerbCall = { verb, ...rest };
  const remote = (value: unknown): value is string => isRemoteAddress(value, profile);
  // A host's check may only refuse. The core builds every `valid` itself, from the request it
  // checked; anything else a profile answers is the profile's error, and refuses (fails closed).
  const hostCheck = (point: VerbCheckPoint, kind: string): VerbRequestCheck | null => {
    const own = profile?.check?.(point, verb, kind, rest, context);
    if (own === undefined || own === null) return null;
    if (isRecord(own) && own.status === "refused" && isNonEmptyString(own.reason_code)) return own;
    return refuse("host_error", null, "request");
  };
  if (rest.depth !== undefined && !(DEPTHS as readonly string[]).includes(rest.depth as string)) {
    return refuse("invalid_field", { verb }, "depth");
  }

  switch (verb) {
    case "map": {
      const kind = rest.request === undefined ? "read" : rest.request;
      if (!isNonEmptyString(kind) || !(MAP_REQUESTS as readonly string[]).includes(kind)) return refuse("unknown_request", null, "request");
      const bad = checkFields(verb, rest, MAP_FIELDS[kind as MapRequest], ["request"]);
      if (bad) return bad;
      if (!isNonEmptyString(rest.start)) return refuse("invalid_field", { verb }, "start");
      // The cursor is the host's: one opaque line the agent gives back.
      if (rest.since !== undefined && (typeof rest.since !== "string" || !CURSOR.test(rest.since))) return refuse("invalid_field", { verb, start: rest.start.trim() }, "since");
      if (kind === "remove" && (typeof rest.member_index !== "number" || !Number.isInteger(rest.member_index) || rest.member_index < 0)) {
        return refuse("invalid_field", { verb }, "member_index");
      }
      if (isListStart(rest.start, context, profile)) {
        // A list is read only in a conversation with the person. It is not reach, and needs none.
        const start = rest.start.trim();
        if (kind !== "read") return refuse("invalid_field", { verb, start }, "request");
        if (context.lists !== true) return refuse("no_lists", null, "start");
        // The host's own check comes after every core refusal.
        const own = hostCheck("map_list", kind);
        if (own) return own;
      } else if (remote(rest.start) && !inReach(rest.start, context)) {
        return refuse("out_of_reach", null, "start");
      }
      return { status: "valid", verb, request: { ...request, request: kind } };
    }
    case "look": {
      const bad = checkFields(verb, rest, VERB_FIELDS.look, []);
      if (bad) return bad;
      if (!isNonEmptyString(rest.target)) return refuse("invalid_field", { verb }, "target");
      if (rest.order !== undefined && rest.order !== "older" && rest.order !== "newer") return refuse("invalid_field", { verb }, "order");
      if (rest.agreement !== undefined && rest.agreement !== "summary" && rest.agreement !== "full") return refuse("invalid_field", { verb }, "agreement");
      if (remote(rest.target) && !inReach(rest.target, context)) return refuse("out_of_reach", null, "target");
      const own = hostCheck("look", "read");
      if (own) return own;
      return { status: "valid", verb, request };
    }
    case "post": {
      const kind = rest.request === undefined ? "entry" : rest.request;
      if (!isNonEmptyString(kind) || !(POST_REQUESTS as readonly string[]).includes(kind)) {
        // A request that is another verb's is refused with the call that has it, when the host has
        // one: the core names no verb of its own for it.
        return refuse("unknown_request", isNonEmptyString(kind) ? profile?.callFor?.(kind) ?? null : null, "request");
      }
      // `post` never changes who can read: people are never its. The call that decides who can read is
      // the host's; a core that knows none names none.
      if (kind === "start_thread" && rest.with !== undefined) return refuse("unexpected_field", profile?.whoCanRead ?? null, "with");
      const bad = checkFields(verb, rest, POST_FIELDS[kind as PostRequest], ["request"]);
      if (bad) return bad;
      if (rest.target !== undefined && !isNonEmptyString(rest.target)) return refuse("invalid_field", { verb }, "target");
      if (kind === "entry") {
        if (!isNonEmptyString(rest.body)) return refuse("invalid_field", { verb, request: "entry" }, "body");
        if (rest.kind !== undefined && !ENTRY_KINDS.has(rest.kind as string)) return refuse("invalid_field", { verb, request: "entry" }, "kind");
        if (rest.kind === "correction" && !isNonEmptyString(rest.supersedes)) return refuse("missing_field", { verb, request: "entry", kind: "correction" }, "supersedes");
        if (rest.kind === "mark" && !isNonEmptyString(rest.mark)) return refuse("missing_field", { verb, request: "entry", kind: "mark" }, "mark");
        if (rest.closed !== undefined && typeof rest.closed !== "boolean") return refuse("invalid_field", { verb, request: "entry" }, "closed");
        if (rest.reply_to !== undefined && !isNonEmptyString(rest.reply_to) && !isStringList(rest.reply_to)) return refuse("invalid_field", { verb, request: "entry" }, "reply_to");
        if (rest.to !== undefined && !isNonEmptyString(rest.to) && !isStringList(rest.to)) return refuse("invalid_field", { verb, request: "entry" }, "to");
        if (remote(rest.target) && !inReach(rest.target as string, context)) return refuse("out_of_reach", null, "target");
        const own = hostCheck("post_entry", kind);
        if (own) return own;
        return { status: "valid", verb, request: { ...request, request: kind } };
      }
      const own = hostCheck("post_start_thread", kind);
      if (own) return own;
      return { status: "valid", verb, request: { ...request, request: kind } };
    }
    case "write": {
      const bad = checkFields(verb, rest, VERB_FIELDS.write, []);
      if (bad) return bad;
      const hasContent = rest.body !== undefined || rest.edits !== undefined || rest.frontmatter !== undefined;
      if (!hasContent && rest.history === undefined) return refuse("missing_field", { verb }, "body");
      if (hasContent && !isNonEmptyString(rest.target)) return refuse("missing_field", { verb }, "target");
      if (rest.body !== undefined && rest.edits !== undefined) return refuse("invalid_field", { verb }, "edits");
      if (rest.body !== undefined && typeof rest.body !== "string") return refuse("invalid_field", { verb }, "body");
      if (rest.edits !== undefined) {
        const ok = Array.isArray(rest.edits) && rest.edits.length > 0
          && rest.edits.every((edit) => isRecord(edit) && isNonEmptyString(edit.find) && typeof edit.replace === "string");
        if (!ok) return refuse("invalid_field", { verb }, "edits");
      }
      if (rest.frontmatter !== undefined) {
        if (!isRecord(rest.frontmatter)) return refuse("invalid_field", { verb }, "frontmatter");
        if (!(rest.target as string).toLowerCase().endsWith(".md")) return refuse("invalid_field", { verb }, "frontmatter");
      }
      if (rest.history !== undefined && !isStringList(rest.history)) return refuse("invalid_field", { verb }, "history");
      if (rest.message !== undefined && (rest.history === undefined || !isNonEmptyString(rest.message))) return refuse("invalid_field", { verb }, "message");
      if (rest.as_read !== undefined && !isPathRevision(rest.as_read)) return refuse("invalid_field", { verb }, "as_read");
      if (remote(rest.target)) return refuse("local_only", { verb: "post", target: rest.target as string }, "target");
      if (isNonEmptyString(rest.target)) {
        const entry = context.entries?.find((candidate) => candidate.path === (rest.target as string).trim());
        if (entry) {
          return refuse("keeps_time", { verb: "post", target: entry.folder, request: "entry", kind: "correction", supersedes: entry.id }, "target");
        }
      }
      return { status: "valid", verb, request };
    }
  }
}

function isPathRevision(value: unknown): value is PathRevision {
  return isRecord(value) && ["worktree", "index", "head"].every((slot) => value[slot] === null || typeof value[slot] === "string");
}

export interface VerbAnswer {
  said: string;
  facts: { outcome: VerbOutcome } & Partial<Record<FactField, unknown>>;
}

export type VerbAnswerProblemCode =
  | "answer_not_object"
  | "said_missing"
  | "said_not_first"
  | "said_forbidden_word"
  | "said_contains_hash"
  | "said_git_command"
  | "said_repeats_unwritten"
  | "facts_missing"
  | "outcome_invalid"
  | "unknown_fact"
  | "fact_invalid"
  | "short_change"
  | "reason_code_missing"
  | "reason_code_invalid"
  | "next_missing"
  | "item_missing"
  | "pending_says_done"
  | "next_invalid"
  | "next_git_command"
  | "credential_in_answer"
  | "list_invalid"
  | "list_field_not_allowed"
  | "list_name_too_long"
  | "list_name_multiline"
  | "list_name_unmarked"
  | "list_email_not_allowed"
  | "sync_not_said"
  | "look_invalid"
  | "local_state_in_share"
  | "access_invalid"
  | "access_without_lists"
  | "who_not_a_handle";

export interface VerbAnswerProblem {
  /** One of the core's codes, or one a host's profile adds. */
  code: VerbAnswerProblemCode | (string & {});
  field?: string;
}

export type VerbAnswerCheck = { status: "valid" } | { status: "invalid"; problems: VerbAnswerProblem[] };

const REASON_CODE = /^[a-z][a-z0-9_]*$/;
const FULL_ID = /^[0-9a-f]{40,}$/;

function containsForbiddenWord(text: string, words: string[]): string | undefined {
  for (const word of words) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`(^|[^A-Za-z0-9_])${escaped}(?=$|[^A-Za-z0-9_])`, "i").test(text)) return word;
  }
  return undefined;
}

/** True when any string in the value, a key or a value at any depth, contains a secret. */
function containsSecret(value: unknown, secrets: string[]): boolean {
  if (typeof value === "string") return secrets.some((secret) => value.includes(secret));
  if (Array.isArray(value)) return value.some((item) => containsSecret(item, secrets));
  if (isRecord(value)) return Object.entries(value).some(([key, item]) => containsSecret(key, secrets) || containsSecret(item, secrets));
  return false;
}

/**
 * Check one answer against schema/verbs.md: `said` first and free of the host's forbidden words and
 * of text the person didn't write; `facts` under the closed field set (the core's, and the
 * profile's) with a valid `outcome`; a refusal with a `reason_code` and a `next` that is a verb call
 * or `null`; and no credential anywhere. Problems are a set: their order carries no meaning.
 */
export function checkVerbAnswer(input: unknown, context: VerbContext = {}, profile?: VerbProfile): VerbAnswerCheck {
  const problems: VerbAnswerProblem[] = [];
  if (!isRecord(input)) return { status: "invalid", problems: [{ code: "answer_not_object" }] };
  const keys = Object.keys(input);
  if (!isNonEmptyString(input.said)) problems.push({ code: "said_missing", field: "said" });
  else {
    if (keys[0] !== "said") problems.push({ code: "said_not_first", field: "said" });
    const word = containsForbiddenWord(input.said, context.forbidden_words ?? []);
    if (word) problems.push({ code: "said_forbidden_word", field: word });
  }
  for (const key of keys) {
    if (key !== "said" && key !== "facts") problems.push({ code: "unknown_fact", field: key });
  }
  if (!isRecord(input.facts)) {
    problems.push({ code: "facts_missing", field: "facts" });
    return { status: "invalid", problems };
  }
  const facts = input.facts;
  const factFields = new Set<string>([...FACT_FIELDS, ...(profile?.factFields ?? [])]);
  if (!(OUTCOMES as readonly string[]).includes(facts.outcome as string)) problems.push({ code: "outcome_invalid", field: "outcome" });
  for (const key of Object.keys(facts)) {
    if (!factFields.has(key)) problems.push({ code: "unknown_fact", field: key });
  }
  // Text the person didn't write is never said back as written: an unknown name not at all, and a
  // refused value only quoted and cut to 60 characters.
  if (typeof input.said === "string") checkUnwritten(input.said, facts.reason_code, context.unwritten ?? [], problems);
  for (const flag of ["saved", "history"]) {
    if (facts[flag] !== undefined && typeof facts[flag] !== "boolean") problems.push({ code: "fact_invalid", field: flag });
  }
  if (facts.shared !== undefined && facts.shared !== true && facts.shared !== false && facts.shared !== "not_checked") {
    problems.push({ code: "fact_invalid", field: "shared" });
  }
  for (const id of ["change", "pin", "now"]) {
    if (facts[id] !== undefined && (typeof facts[id] !== "string" || !FULL_ID.test(facts[id] as string))) {
      problems.push({ code: id === "change" ? "short_change" : "fact_invalid", field: id });
    }
  }
  if (facts.address !== undefined && (typeof facts.address !== "string" || !HTTPS.test(facts.address))) problems.push({ code: "fact_invalid", field: "address" });
  if (facts.counts !== undefined) {
    const counts = facts.counts;
    const ok = isRecord(counts) && Object.entries(counts).every(([name, n]) => COUNT_NAME.test(name) && typeof n === "number" && Number.isInteger(n) && n >= 0);
    if (!ok) problems.push({ code: "fact_invalid", field: "counts" });
  }
  if (facts.list !== undefined) checkList(facts.list, problems, profile);
  if (facts.access !== undefined) checkAccess(facts.access, problems, context, profile);
  if (isRecord(facts.look) && facts.look.address !== undefined) checkHostedLook(facts.look, problems, profile);
  if (facts.outcome === "refused" || facts.outcome === "partial" || facts.outcome === "pending") {
    if (facts.reason_code === undefined) problems.push({ code: "reason_code_missing", field: "reason_code" });
    else if (typeof facts.reason_code !== "string" || !REASON_CODE.test(facts.reason_code)) problems.push({ code: "reason_code_invalid", field: "reason_code" });
  }
  if (facts.outcome === "refused") {
    if (!("next" in facts)) problems.push({ code: "next_missing", field: "next" });
    else if (facts.next !== null && (!isRecord(facts.next) || ![...VERBS, ...Object.keys(profile?.verbs ?? {})].includes(facts.next.verb as string))) {
      problems.push({ code: "next_invalid", field: "next" });
    }
  } else if (facts.outcome === "pending") {
    // An act that waits always names the item to look at, and `next` is the `look` at it.
    if (facts.item === undefined) problems.push({ code: "item_missing", field: "item" });
    if (!("next" in facts)) problems.push({ code: "next_missing", field: "next" });
    else if (!isRecord(facts.next) || facts.next.verb !== "look") problems.push({ code: "next_invalid", field: "next" });
    // Nothing in it says the act happened.
    if (facts.shared === true) problems.push({ code: "pending_says_done", field: "shared" });
    if (facts.saved === true) problems.push({ code: "pending_says_done", field: "saved" });
    if (facts.history === true) problems.push({ code: "pending_says_done", field: "history" });
    if (facts.change !== undefined) problems.push({ code: "pending_says_done", field: "change" });
  } else if (facts.next !== undefined) {
    problems.push({ code: "next_invalid", field: "next" });
  }
  // A cursor the host can't answer from points back to the same `map` without `since`.
  if (facts.reason_code === "cursor_expired") {
    const next = facts.next;
    if (!isRecord(next) || next.verb !== "map" || next.since !== undefined) problems.push({ code: "next_invalid", field: "next" });
  }
  // The cursor is the host's: one opaque line, given back and never parsed.
  if (facts.cursor !== undefined && (typeof facts.cursor !== "string" || !CURSOR.test(facts.cursor))) {
    problems.push({ code: "fact_invalid", field: "cursor" });
  }
  // The host's own answer checks add problems of their own; they never see or change the core's.
  const own = profile?.checkAnswer?.(input, facts, context);
  if (Array.isArray(own)) for (const problem of own) if (isRecord(problem) && isNonEmptyString(problem.code)) problems.push(problem);
  // Guard 2: no string anywhere in the answer, a key or a value, carries a credential the host holds.
  // The problem names the field, never the value. When the field name itself would carry one, the
  // problem names the slot that holds it (`facts` or `answer`), and any other problem that would echo
  // such a name is replaced the same way, so no report carries a credential.
  const secrets = (context.secrets ?? []).filter((secret) => secret.length > 0);
  if (secrets.length) {
    for (const [key, value] of Object.entries(input)) {
      if (key === "facts") {
        for (const [field, fact] of Object.entries(facts)) {
          if (containsSecret(field, secrets)) problems.push({ code: "credential_in_answer", field: "facts" });
          else if (containsSecret(fact, secrets)) problems.push({ code: "credential_in_answer", field });
        }
      } else if (containsSecret(key, secrets)) {
        problems.push({ code: "credential_in_answer", field: "answer" });
      } else if (containsSecret(value, secrets)) {
        problems.push({ code: "credential_in_answer", field: key });
      }
    }
    const factKeys = new Set(Object.keys(facts));
    const blanked = problems.map((problem) =>
      problem.field !== undefined && containsSecret(problem.field, secrets)
        ? { code: "credential_in_answer" as const, field: factKeys.has(problem.field) ? "facts" : "answer" }
        : problem,
    );
    const seen = new Set<string>();
    problems.length = 0;
    for (const problem of blanked) {
      const id = `${problem.code}:${problem.field ?? ""}`;
      if (!seen.has(id)) { seen.add(id); problems.push(problem); }
    }
  }
  // Problems are a set: one of each code and field.
  const unique = problems.filter((problem, index) => problems.findIndex((other) => other.code === problem.code && other.field === problem.field) === index);
  return unique.length ? { status: "invalid", problems: unique } : { status: "valid" };
}

/** The longest stretch of a refused value a `said` may show, inside quotes. */
export const SAID_QUOTE_MAX = 60;

/**
 * Text the person didn't write, said back. An unknown request or tool name (`unknown_request`,
 * `unknown_verb`) is never said back. Any other such text appears only inside quotes, and only its
 * first 60 characters.
 */
function checkUnwritten(said: string, reasonCode: unknown, unwritten: string[], problems: VerbAnswerProblem[]): void {
  const unknownName = reasonCode === "unknown_request" || reasonCode === "unknown_verb";
  for (const text of unwritten.filter((value) => value.length > 0)) {
    if (unknownName) {
      if (said.includes(text)) problems.push({ code: "said_repeats_unwritten", field: "said" });
      continue;
    }
    // Every quoted stretch is at most 60 characters, and nothing of the text stands outside quotes.
    const quoted = [...said.matchAll(/["“]([^"”]*)["”]/g)];
    const outside = quoted.reduce((rest, match) => rest.replace(match[0], ""), said);
    const head = text.slice(0, Math.min(text.length, 20));
    const tooLong = quoted.some((match) => text.startsWith(match[1].replace(/…$/, "")) && [...match[1]].length > SAID_QUOTE_MAX + 1);
    if (outside.includes(head) || tooLong) problems.push({ code: "said_repeats_unwritten", field: "said" });
  }
}

/** A list: items with the allowed fields only, names one line, cut, and marked as others', handles by shape. */
function checkList(list: unknown, problems: VerbAnswerProblem[], profile?: VerbProfile): void {
  if (!Array.isArray(list)) { problems.push({ code: "list_invalid", field: "list" }); return; }
  const allowed = new Set<string>([...LIST_ITEM_FIELDS, ...(profile?.listItemFields ?? [])]);
  list.forEach((item, index) => {
    const at = `list[${index}]`;
    if (!isRecord(item) || !isNonEmptyString(item.address) || !isNonEmptyString(item.kind)) { problems.push({ code: "list_invalid", field: at }); return; }
    for (const key of Object.keys(item)) {
      if (!allowed.has(key)) problems.push({ code: "list_field_not_allowed", field: `${at}.${key}` });
    }
    // Text others wrote outside `name` has a fixed shape: an address, a kind from the closed set, a
    // level that is one word, an instant. A sentence in any of them is refused.
    if (!isRemoteAddress(item.address, profile)) problems.push({ code: "list_invalid", field: `${at}.address` });
    if (!(LIST_KINDS as readonly string[]).includes(item.kind)) problems.push({ code: "list_invalid", field: `${at}.kind` });
    if (item.level !== undefined && (typeof item.level !== "string" || !LEVEL.test(item.level))) problems.push({ code: "list_invalid", field: `${at}.level` });
    if (item.time !== undefined && (typeof item.time !== "string" || !ISO_INSTANT.test(item.time))) problems.push({ code: "list_invalid", field: `${at}.time` });
    if (item.who !== undefined && !isHandle(item.who)) problems.push({ code: "who_not_a_handle", field: `${at}.who` });
    if (item.name !== undefined) {
      if (typeof item.name !== "string") problems.push({ code: "list_invalid", field: `${at}.name` });
      else {
        if (CONTROL_OR_BREAK.test(item.name)) problems.push({ code: "list_name_multiline", field: `${at}.name` });
        if ([...item.name].length > LIST_NAME_MAX) problems.push({ code: "list_name_too_long", field: `${at}.name` });
        if (item.by_others !== true) problems.push({ code: "list_name_unmarked", field: `${at}.by_others` });
      }
    }
    if (item.by_others !== undefined && typeof item.by_others !== "boolean") problems.push({ code: "list_invalid", field: `${at}.by_others` });
  });
}

/** Who can read an item: `not_checked`, or public and people by handle and level; a profile adds its own keys. */
function checkAccess(access: unknown, problems: VerbAnswerProblem[], context: VerbContext, profile?: VerbProfile): void {
  if (access === "not_checked") return;
  if (!isRecord(access)) { problems.push({ code: "access_invalid", field: "access" }); return; }
  // An item's readers are a list: filled only in a conversation with the person, never for a
  // listener or a launched child, which get `not_checked`.
  if (context.lists !== true) problems.push({ code: "access_without_lists", field: "access" });
  const keys = new Set(["public", "people", ...(profile?.accessFields ?? [])]);
  for (const key of Object.keys(access)) {
    if (!keys.has(key)) problems.push({ code: "access_invalid", field: `access.${key}` });
  }
  if (typeof access.public !== "boolean") problems.push({ code: "access_invalid", field: "access.public" });
  const rowKeys = new Set(["who", "level", ...(profile?.accessRowFields ?? [])]);
  if (!Array.isArray(access.people)) problems.push({ code: "access_invalid", field: "access.people" });
  else access.people.forEach((person, index) => {
    // A level is the host's word, or `other`: one word, never a sentence.
    const shaped = isRecord(person) && Object.keys(person).every((key) => rowKeys.has(key)) && typeof person.level === "string" && LEVEL.test(person.level);
    if (!shaped) problems.push({ code: "access_invalid", field: `access.people[${index}]` });
    else if (!isHandle(person.who)) problems.push({ code: "who_not_a_handle", field: `access.people[${index}].who` });
  });
}

/** A Note or a folder in a root on a remote: `@<root>//<position>`, the root by its id. */
const HOSTED_POSITION_ADDRESS = /^@n_[0-9a-f]+\/\/[^\s]*$/;

/**
 * A look at something on a remote: the same representation as a local look, by its address and
 * never by a path on this machine, with the revision a hash over what was returned at that rung.
 */
function checkHostedLook(look: Record<string, unknown>, problems: VerbAnswerProblem[], profile?: VerbProfile): void {
  const bad = (field: string) => problems.push({ code: "look_invalid", field: `look.${field}` });
  for (const local of ["path", "member", "reference"]) if (look[local] !== undefined) bad(local);
  if (!isRemoteAddress(look.address, profile) && !(typeof look.address === "string" && HOSTED_POSITION_ADDRESS.test(look.address))) bad("address");
  if (look.placement !== "remote") bad("placement");
  if (!(HOSTED_LOOK_KINDS as readonly string[]).includes(look.kind as string)) bad("kind");
  if (!(DEPTHS as readonly string[]).includes(look.depth as string)) bad("depth");
  if (typeof look.revision !== "string" || !/^sha256:[0-9a-f]{64}$/.test(look.revision)) bad("revision");
  if (typeof look.position !== "string" || CONTROL_OR_BREAK.test(look.position)) bad("position");
  if (look.post !== undefined && look.kind !== "post") bad("post");
  if (look.kind === "post" && !isRecord(look.post)) bad("post");
}

function renderFact(value: unknown): string {
  if (value === null) return "none";
  if (typeof value === "string") return value;
  if (typeof value === "boolean" || typeof value === "number") return String(value);
  return JSON.stringify(value);
}

/** The one human-readable render: `said`, a blank line, then the facts one per line: the core's in FACT_FIELDS order, then the profile's. */
export function renderVerbAnswer(answer: VerbAnswer, profile?: VerbProfile): string {
  const lines = [answer.said, ""];
  for (const field of [...FACT_FIELDS, ...(profile?.factFields ?? [])]) {
    const value = (answer.facts as Record<string, unknown>)[field];
    if (value === undefined) continue;
    lines.push(`${field}: ${renderFact(value)}`);
  }
  return lines.join("\n");
}
