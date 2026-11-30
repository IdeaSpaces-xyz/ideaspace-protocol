// The IdeaSpaces profile of the verbs: what our CLI adds to the protocol's four for our remote.
//
// Handed off from the protocol on 2026-11-29. The human: "Protocol shouldn't have things whih are very
// specific to our service. Thos should go into our CLI"; "Share is service specific so that is CLI
// part and it shouldn't be in protocol"; "yes, we should move sync and share out." So `share` and
// `sync` are verbs of ours, whole: their requests, refusals, guards and checks are here, and the core
// (`src/verbs.ts`) knows neither. It calls this profile only through `VerbProfile`'s hooks.
//
// Decided on 2026-11-29 and written in here: what sync sends is a repo (`not_a_repo`); a reader is never
// given the past, so a share takes no `history`; the levels are read, copy and collaborate (4.32), with
// collaborate carrying the past and Git, and no Commenter.

import {
  isHandle,
  isRemoteAddress,
  type VerbAnswerProblem,
  type VerbCall,
  type VerbContext,
  type VerbProfile,
  type VerbRequestCheck,
} from "../../src/verbs.js";

/** Our one namespace on every route. */
export const IDEASPACES_NAMESPACE = "ideaspaces";

/** The verbs we add to the protocol's four. */
export const IDEASPACES_VERBS = ["share", "sync"] as const;

/**
 * Our levels, lowest first (4.32): read, to see it as it is now; copy, a snapshot of a repo with no
 * past; collaborate, to change it, with its past and Git. A Thread's own `read_and_post` stays, as a
 * Thread's admission, not a level of content.
 */
export const IDEASPACES_LEVELS = ["read", "copy", "collaborate", "read_and_post"] as const;

/** An access row's level: one of ours, or `other` for a bundle that is none of them. */
export const IDEASPACES_READER_LEVELS = [...IDEASPACES_LEVELS, "other"] as const;

/** Which part of the account a row of `map ideaspaces` belongs to, beside an organisation's `hostname:`. */
export const IDEASPACES_LIST_GROUPS = ["personal", "shared"] as const;

/** `share`'s requests. `share` is its plain form. */
export const SHARE_REQUESTS = ["share", "place", "visibility", "link", "knock", "revoke"] as const;

/** `sync`'s four requests, named as Git names them: `sync` (pull, then push), `status`, `pull`, `push`. */
export const SYNC_REQUESTS = ["sync", "status", "pull", "push"] as const;
export type SyncRequest = (typeof SYNC_REQUESTS)[number];

/** Other names our agents reach for, and the request each resolves to. */
export const SYNC_REQUEST_ALIASES: Readonly<Record<string, SyncRequest>> = { make_same: "sync", check: "status", bring_in: "pull", fetch: "status" };

/** What `status` answers in `facts.in_sync`. */
export const IN_SYNC_STATES = ["same", "newer_here", "newer_there", "newer_both", "only_here"] as const;

/** Where one changed file in `facts.changes` is new. */
export const CHANGE_PLACES = ["here", "there", "both"] as const;
export const CHANGE_PATH_MAX = 240;

/** The acts a person can have asked for, as a host records them in `context.person_asked`. */
export const ACT_WORDS = ["share", "place", "public", "private", "link", "knock"] as const;

/** Our refusal codes, beside the core's. */
export const IDEASPACES_REASON_CODES = [
  "not_from_person", "person_only", "person_press", "not_on_remote", "new_to_person", "limit_reached",
  "redirected", "not_a_repo", "secrets_found", "check_failed", "changed_in_both", "newer_there",
] as const;

/** Our fact fields, beside the core's. */
export const IDEASPACES_FACT_FIELDS = ["with", "from", "level", "public", "where", "in_sync", "changes", "synced", "until"] as const;

/**
 * The words a `said` sentence, and each verb description's lines, never contain: AX's list (verbs.md,
 * "Words `said` never contains"). Whole words, case-insensitive. Our hosts pass it as `context.forbidden_words`.
 */
export const SAID_FORBIDDEN_WORDS = [
  "git", "commit", "commits", "committed", "committing", "uncommitted",
  "push", "pushes", "pushed", "pushing", "unpushed",
  "pull", "pulls", "pulled", "pulling", "fetch", "fetched", "fetches", "fetching",
  "merge", "merges", "merged", "merging", "rebase", "rebased", "rebasing",
  "branch", "branches", "checkout", "clone", "clones", "cloned", "cloning", "stash", "stashed", "diff", "diffs",
  "staged", "staging", "unstaged", "untracked", "worktree", "HEAD",
  "repository", "repositories", "repo", "repos", "remote", "remotes", "upstream",
  "sha", "hash",
  "fork", "forks", "forked", "forking", "origin", "squash", "amend", "amended", "revert", "reverted", "detached",
  "Vault", "Vaults",
] as const;

const OUR_ADDRESS = /^(ideaspaces|thread:x_[0-9a-f]+|x_[0-9a-f]+|person:[^\s]+|hostname:[^\s]+|space:[^\s]+)$/i;
const OUR_LIST_START = /^(ideaspaces|team|hostname:[^\s]+|person:[^\s]+)$/i;
const HOSTNAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const AGENT_NAME = /^agent:[^\s:][^:]*$/i;
const STORED_ID = /^((person:)?user_\d+|(agent:)?n_[0-9a-f]+)$/i;
const HANDLE = /^@[A-Za-z0-9][A-Za-z0-9_-]{0,38}$/;
const HTTPS = /^https:\/\/[^\s]+$/i;
const CONTROL_OR_BREAK = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
/** A hash is seven or more hex characters with both a digit and a letter. */
const HASH_RUN = /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,}\b/i;
const GIT_COMMAND = /(^|[\s`'"(])git\s+[a-z-]+/i;

type Fields = { required: string[]; optional: string[] };
const SHARE_FIELDS: Record<string, Fields & { spoken?: string[]; reach_exempt?: boolean }> = {
  share: { required: ["target", "with"], optional: ["grade"] },
  place: { required: ["target", "under"], optional: [], spoken: ["under"] },
  visibility: { required: ["target", "public"], optional: [] },
  link: { required: ["target"], optional: [] },
  knock: { required: ["target", "body"], optional: [], reach_exempt: true },
  revoke: { required: ["target", "from"], optional: [] },
};
const SYNC_FIELDS: Fields = { required: ["target"], optional: ["request"] };
const POST_REQUESTS = ["entry", "start_thread"];

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const nonEmpty = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const isHost = (value: string) => HOSTNAME.test(value);
const isOrg = (value: unknown) => typeof value === "string" && /^hostname:/i.test(value) && isHost(value.slice("hostname:".length));
const remote = (value: unknown): value is string => isRemoteAddress(value, IDEASPACES_PROFILE);
const words = (context: VerbContext, field: string): string[] => (Array.isArray(context[field]) ? (context[field] as string[]) : []);

function refuse(reason_code: string, next: VerbCall | null, field?: string): VerbRequestCheck {
  return (field === undefined ? { status: "refused", reason_code, next } : { status: "refused", reason_code, field, next }) as VerbRequestCheck;
}

function checkFields(verb: string, rest: Record<string, unknown>, fields: Fields, exempt: string[]): VerbRequestCheck | null {
  for (const field of fields.required) if (rest[field] === undefined) return refuse("missing_field", { verb }, field);
  const allowed = new Set([...fields.required, ...fields.optional, ...exempt]);
  for (const field of Object.keys(rest)) if (!allowed.has(field)) return refuse("unexpected_field", { verb }, field);
  return null;
}

const fromPerson = (value: string, context: VerbContext) =>
  words(context, "person_named").some((word) => word.trim().toLowerCase() === value.trim().toLowerCase());
const inReach = (address: string, context: VerbContext) => (context.reach ?? []).includes(address.trim());

/** A local path that is one of the host's roots on our remote, or inside one. */
export function localPlace(path: string, roots: string[] | undefined): "root" | "inside" | null {
  const target = path.trim().replace(/\/+$/, "");
  for (const listed of roots ?? []) {
    const root = listed.trim().replace(/\/+$/, "");
    if (!root) continue;
    if (target === root) return "root";
    if (target.startsWith(`${root}/`)) return "inside";
  }
  return null;
}

/** A request name, or one of our other names for it, as the `sync` request it is; else null. */
export function resolveSyncRequest(name: unknown): SyncRequest | null {
  if (typeof name !== "string") return null;
  if ((SYNC_REQUESTS as readonly string[]).includes(name)) return name as SyncRequest;
  return SYNC_REQUEST_ALIASES[name] ?? null;
}

/** Who a `share` names, typed: a handle, an address (for now), `team`, an org by host, an agent by name. Never a stored id. */
export function isTypedWho(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const who = value.trim();
  if (STORED_ID.test(who)) return false;
  if (HANDLE.test(who) || EMAIL.test(who) || who.toLowerCase() === "team") return true;
  if (/^hostname:/i.test(who)) return isOrg(who);
  return AGENT_NAME.test(who);
}

/** A stored id by shape. Nobody types one. */
export function isStoredId(value: unknown): value is string {
  return typeof value === "string" && STORED_ID.test(value.trim());
}

/** The call that has a request another verb doesn't: ours, or null. */
function callFor(kind: string): VerbCall | null {
  if ((SHARE_REQUESTS as readonly string[]).includes(kind)) return kind === "share" ? { verb: "share" } : { verb: "share", request: kind };
  const asSync = kind === "publish" ? "sync" : kind === "sync_check" ? "status" : resolveSyncRequest(kind);
  if (asSync) return asSync === "sync" ? { verb: "sync" } : { verb: "sync", request: asSync };
  return null;
}

/** `sync`: keep this computer and our remote the same. Checked against nothing the person said. */
function validateSync(request: VerbCall, _context: VerbContext): VerbRequestCheck {
  const { verb, ...rest } = request;
  const asked = rest.request === undefined ? "sync" : rest.request;
  const kind = resolveSyncRequest(asked);
  if (kind === null) {
    if (nonEmpty(asked) && (SHARE_REQUESTS as readonly string[]).includes(asked)) return refuse("unknown_request", asked === "share" ? { verb: "share" } : { verb: "share", request: asked }, "request");
    if (nonEmpty(asked) && POST_REQUESTS.includes(asked)) return refuse("unknown_request", { verb: "post", request: asked }, "request");
    return refuse("unknown_request", null, "request");
  }
  // A sync changes what is there, never who can read: people, a level and a place are share's.
  for (const field of ["with", "from", "grade", "public", "under", "history"]) {
    if (rest[field] !== undefined) return refuse("unexpected_field", { verb: "share" }, field);
  }
  const bad = checkFields(verb, rest, SYNC_FIELDS, []);
  if (bad) return bad;
  const repo = rest.target;
  if (!nonEmpty(repo)) return refuse("invalid_field", { verb }, "target");
  if (remote(repo)) return refuse("invalid_field", { verb: "look", target: repo.trim() }, "target");
  return { status: "valid", verb, request: { ...request, request: kind } };
}

/** `share`: decide who can read what is on our remote. Its guards are ours. */
function validateShare(request: VerbCall, context: VerbContext): VerbRequestCheck {
  const { verb, ...rest } = request;
  const kind = rest.request === undefined ? "share" : rest.request;
  if (!nonEmpty(kind) || !(SHARE_REQUESTS as readonly string[]).includes(kind)) {
    if (nonEmpty(kind) && POST_REQUESTS.includes(kind)) return refuse("unknown_request", { verb: "post", request: kind }, "request");
    // Sharing never syncs: a sync asked of `share` is refused with the sync call.
    const sync = nonEmpty(kind) ? callFor(kind) : null;
    if (sync && sync.verb === "sync") return refuse("unknown_request", sync, "request");
    return refuse("unknown_request", null, "request");
  }
  const spec = SHARE_FIELDS[kind];
  // Guard 3, first: a take back from anyone but the person is refused before any field is looked at.
  if (kind === "revoke" && context.caller !== "person") return refuse("person_only", null);
  // Nobody named: who can read a thing is `look`'s to answer. Of a thing only here, the call that
  // works is the one that puts it on our remote.
  if (kind === "share" && rest.with === undefined && nonEmpty(rest.target)) {
    const named = rest.target.trim();
    const onlyHere = !remote(named) && localPlace(named, words(context, "on_remote")) === null;
    return refuse("missing_field", onlyHere ? { verb: "sync", target: named } : { verb: "look", target: named }, "with");
  }
  const next: VerbCall = kind === "share" ? { verb } : { verb, request: kind };
  const bad = checkFields(verb, rest, spec, ["request"]);
  if (bad) return bad;
  if (!nonEmpty(rest.target)) return refuse("invalid_field", next, "target");
  const target = rest.target.trim();
  for (const who of ["with", "from"]) {
    if (rest[who] !== undefined && !isTypedWho(rest[who])) return refuse("invalid_field", next, who);
  }
  if (rest.grade !== undefined && !(IDEASPACES_LEVELS as readonly string[]).includes(rest.grade as string)) return refuse("invalid_field", next, "grade");
  if (kind === "visibility" && typeof rest.public !== "boolean") return refuse("invalid_field", next, "public");
  if (kind === "place" && !nonEmpty(rest.under)) return refuse("invalid_field", next, "under");
  if (kind === "knock" && !nonEmpty(rest.body)) return refuse("invalid_field", next, "body");
  // The person's own take back (caller: person, which no request can set) always works.
  if (kind === "revoke") return { status: "valid", verb, request: { ...request, request: kind } };
  const byPerson = context.caller === "person";
  // Guard 1, the act: what the person asked for, before where, who and what. Fails closed.
  const act = kind === "visibility" ? (rest.public ? "public" : "private") : kind;
  if (!byPerson && !words(context, "person_asked").includes(act)) return refuse("not_from_person", null, "request");
  // `share` is decided from what is on our remote, never from what is on this computer.
  const local = !remote(target);
  if (local) {
    if (kind === "knock") return refuse("invalid_field", next, "target");
    const where = localPlace(target, words(context, "on_remote"));
    // A folder or a Note inside a Space is shared to read only.
    if (where === "inside" && kind === "share" && rest.grade !== undefined && rest.grade !== "read") return refuse("invalid_field", next, "grade");
    if (where === null) return refuse("not_on_remote", { verb: "sync", target }, "target");
  }
  if (!byPerson) {
    // Guard 1, who and what: from the person's own words. Fails closed.
    const spoken: Array<[string, unknown]> = [["target", target]];
    if (rest.with !== undefined) spoken.push(["with", rest.with]);
    for (const field of spec.spoken ?? []) spoken.push([field, rest[field]]);
    // The lowest level needs no word; a Thread's "read and post" is the default for a person, and
    // not for an agent. Every other level is a word the person said.
    const grade = rest.grade as string | undefined;
    const agentInvited = typeof rest.with === "string" && /^agent:/i.test(rest.with.trim());
    if (grade !== undefined && grade !== "read" && !(grade === "read_and_post" && !agentInvited)) spoken.push(["grade", grade]);
    for (const [field, value] of spoken) {
      if (!fromPerson(value as string, context)) return refuse("not_from_person", null, field);
    }
  }
  // Reach. A knock is at something the conversation cannot read, so the person's naming it is the control.
  if (!spec.reach_exempt && !local && !inReach(target, context)) return refuse("out_of_reach", null, "target");
  // What can't be undone waits for the person's press: a share to collaborate, which carries the past
  // and Git, and making public.
  if (!byPerson && ((kind === "share" && rest.grade === "collaborate") || (kind === "visibility" && rest.public === true))) {
    return refuse("person_press", null, kind === "visibility" ? "public" : "grade");
  }
  return { status: "valid", verb, request: { ...request, request: kind } };
}

/** An access row: one of our levels, or `other`. No row gives a reader the past. */
function ourRow(row: unknown, own: string): boolean {
  if (!isRecord(row)) return false;
  if (Object.keys(row).some((key) => key !== "level" && key !== own)) return false;
  return (IDEASPACES_READER_LEVELS as readonly string[]).includes(row.level as string);
}

function anyStringMatches(value: unknown, pattern: RegExp): boolean {
  if (typeof value === "string") return pattern.test(value);
  if (Array.isArray(value)) return value.some((item) => anyStringMatches(item, pattern));
  if (isRecord(value)) return Object.values(value).some((item) => anyStringMatches(item, pattern));
  return false;
}

export const IDEASPACES_PROFILE: VerbProfile = {
  name: "IdeaSpaces",
  isRemoteAddress: (value) => OUR_ADDRESS.test(value),
  isListStart: (start) => OUR_LIST_START.test(start),
  verbs: { share: validateShare, sync: validateSync },
  callFor,
  whoCanRead: { verb: "share" },
  factFields: IDEASPACES_FACT_FIELDS,
  reasonCodes: IDEASPACES_REASON_CODES,
  listItemFields: ["email", "group"],
  accessFields: ["teams", "pending"],

  check(point, verb, kind, rest, _context) {
    switch (point) {
      case "map_list": {
        // By shape: a person is a handle and an org a host name.
        const start = (rest.start as string).trim();
        if (/^person:/i.test(start) && !isHandle(start.slice("person:".length))) return refuse("invalid_field", { verb }, "start");
        if (/^hostname:/i.test(start) && !isHost(start.slice("hostname:".length))) return refuse("invalid_field", { verb }, "start");
        if (rest.kind === "people" && !/^(team|hostname:)/i.test(start)) return refuse("invalid_field", { verb, start }, "kind");
        return null;
      }
      case "look": {
        // A Space's Agreement is an item of its own; where a Thread's is kept is Backend's question 7.
        if (rest.agreement === undefined) return null;
        const target = (rest.target as string).trim();
        const root = /^repo:(n_[0-9a-f]+)$/i.exec(target)?.[1];
        if (root) return refuse("unexpected_field", { verb, target: `@${root}//_agent/agreement.md` }, "agreement");
        if (remote(target)) return refuse("unexpected_field", null, "agreement");
        return null;
      }
      case "post_entry":
        // On our remote a Thread's place decides who reads it, so moving one there is `share`'s `place`.
        if (rest.parent !== undefined && remote(rest.target)) {
          return refuse("unexpected_field", { verb: "share", request: "place", target: (rest.target as string).trim() }, "parent");
        }
        return null;
      case "post_start_thread":
        if (remote(rest.target)) {
          if ((rest.target as string).trim() !== "ideaspaces") return refuse("invalid_field", { verb: "share", request: "place" }, "target");
          if (rest.parent !== undefined) return refuse("unexpected_field", { verb: "share", request: "place" }, "parent");
        }
        return null;
      default:
        return null;
    }
  },

  checkAnswer(answer, facts, context: VerbContext): VerbAnswerProblem[] {
    const problems: VerbAnswerProblem[] = [];
    const push = (code: string, field?: string) => problems.push(field === undefined ? { code } : { code, field });
    if (typeof answer.said === "string") {
      if (HASH_RUN.test(answer.said)) push("said_contains_hash", "said");
      if (GIT_COMMAND.test(answer.said)) push("said_git_command", "said");
    }
    if (facts.outcome === "refused" && isRecord(facts.next) && anyStringMatches(facts.next, GIT_COMMAND)) push("next_git_command", "next");
    if (facts.public !== undefined && typeof facts.public !== "boolean") push("fact_invalid", "public");
    // Who an act reached, as the service confirmed it: a handle or an org, never an address typed.
    for (const who of ["with", "from"]) {
      if (facts[who] !== undefined && !(isHandle(facts[who]) || isOrg(facts[who]))) push("who_not_a_handle", who);
    }
    if (facts.level !== undefined && !(IDEASPACES_LEVELS as readonly string[]).includes(facts.level as string)) push("fact_invalid", "level");
    if (facts.where !== undefined && (typeof facts.where !== "string" || !HTTPS.test(facts.where))) push("fact_invalid", "where");
    if (facts.in_sync !== undefined && !(IN_SYNC_STATES as readonly string[]).includes(facts.in_sync as string)) push("fact_invalid", "in_sync");
    // What differs, by file and by who: a path is one line others may have named; who a handle.
    if (facts.changes !== undefined) {
      if (!Array.isArray(facts.changes)) push("fact_invalid", "changes");
      else facts.changes.forEach((change, index) => {
        const at = `changes[${index}]`;
        const ok = isRecord(change)
          && Object.keys(change).every((key) => key === "path" || key === "where" || key === "who" || key === "marked")
          && (change.marked === undefined || (change.marked === true && change.where === "both"))
          && typeof change.path === "string" && change.path.length > 0 && [...change.path].length <= CHANGE_PATH_MAX && !CONTROL_OR_BREAK.test(change.path)
          && (CHANGE_PLACES as readonly string[]).includes(change.where as string);
        if (!ok) push("fact_invalid", at);
        else if (change.who !== undefined && !isHandle(change.who)) push("who_not_a_handle", `${at}.who`);
      });
    }
    // A push refused because our remote has what this computer doesn't names the call that brings it in.
    if (facts.reason_code === "newer_there") {
      const next = facts.next;
      if (!isRecord(next) || next.verb !== "sync" || !(next.request === undefined || next.request === "sync" || next.request === "pull")) push("next_invalid", "next");
    }
    // A sync done on the way to a share is said in the share's answer, so the person hears both.
    if (facts.synced !== undefined && typeof facts.synced !== "boolean") push("fact_invalid", "synced");
    if (facts.synced === true && typeof answer.said === "string" && !/\bsync(ed|s|ing)?\b/i.test(answer.said)) push("sync_not_said", "said");
    // A share says nothing about this computer: an answer that names who or a level carries no fact
    // that compares the two.
    if (facts.with !== undefined || facts.level !== undefined) {
      for (const field of ["in_sync", "changes"]) if (facts[field] !== undefined) push("local_state_in_share", field);
      if (isRecord(facts.counts)) {
        for (const name of ["to_send", "to_receive", "not_in_history", "not_synced", "sent", "received"]) {
          if (facts.counts[name] !== undefined) push("local_state_in_share", `counts.${name}`);
        }
      }
    }
    if (Array.isArray(facts.list)) {
      facts.list.forEach((item, index) => {
        if (!isRecord(item)) return;
        const at = `list[${index}]`;
        if (item.group !== undefined) {
          const group = item.group;
          const ok = typeof group === "string" && ((IDEASPACES_LIST_GROUPS as readonly string[]).includes(group) || (/^hostname:/.test(group) && isHost(group.slice("hostname:".length))));
          if (!ok) push("list_invalid", `${at}.group`);
        }
        // An address is shown to nobody, except to an organisation's owner for addresses at its own host name.
        if (item.email !== undefined) {
          const host = typeof context.list_host === "string" ? context.list_host.trim().toLowerCase() : "";
          const ok = typeof item.email === "string" && EMAIL.test(item.email) && item.kind === "person" && !!host && item.email.toLowerCase().endsWith(`@${host}`);
          if (!ok) push("list_email_not_allowed", `${at}.email`);
        }
      });
    }
    if (isRecord(facts.access)) {
      const access = facts.access;
      if (Array.isArray(access.people)) {
        access.people.forEach((row, index) => {
          if (isRecord(row) && isHandle(row.who) && !ourRow(row, "who")) push("access_invalid", `access.people[${index}]`);
        });
      }
      if (!Array.isArray(access.teams)) push("access_invalid", "access.teams");
      else access.teams.forEach((team, index) => {
        if (!ourRow(team, "hostname") || !isRecord(team) || typeof team.hostname !== "string" || !isHost(team.hostname)) push("access_invalid", `access.teams[${index}]`);
      });
      if (typeof access.pending !== "number" || !Number.isInteger(access.pending) || access.pending < 0) push("access_invalid", "access.pending");
    }
    return problems;
  },
};
