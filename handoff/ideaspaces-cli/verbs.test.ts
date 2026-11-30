import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkVerbAnswer,
  FACT_FIELDS,
  MAP_REQUESTS,
  POST_REQUESTS,
  renderVerbAnswer,
  spellVerb,
  validateVerbRequest,
  VERB_REASON_CODES,
  VERBS,
  type VerbAnswer,
  type VerbContext,
  type VerbRoute,
  type Verb,
  VERB_ROUTES,
} from "../../src/verbs.js";
import {
  ACT_WORDS,
  CHANGE_PLACES,
  IDEASPACES_FACT_FIELDS,
  IN_SYNC_STATES,
  isStoredId,
  isTypedWho,
  SHARE_REQUESTS,
  SYNC_REQUESTS,
  SYNC_REQUEST_ALIASES,
  IDEASPACES_LEVELS as LEVELS,
  IDEASPACES_NAMESPACE,
  IDEASPACES_PROFILE as PROFILE,
  IDEASPACES_REASON_CODES,
  SAID_FORBIDDEN_WORDS,
} from "./profile.js";

interface Vector {
  id: string;
  operation: "spell_verb" | "validate_request" | "check_answer" | "render_answer";
  covers: string[];
  context?: VerbContext;
  request?: Record<string, unknown>;
  answer?: Record<string, unknown>;
  expected?: unknown;
  cases?: Array<Record<string, unknown>>;
}

const manifest = JSON.parse(
  readFileSync(new URL("verbs.vectors.json", import.meta.url), "utf-8"),
) as {
  format: string;
  verbs: string[];
  post_requests: string[];
  share_requests: string[];
  verbs: string[];
  sync_requests: string[];
  in_sync_states: string[];
  change_places: string[];
  act_words: string[];
  sync_request_aliases: Record<string, string>;
  namespace: string;
  routes: Record<string, string>;
  levels: string[];
  said_forbidden_words: string[];
  in_sync_states: string[];
  change_places: string[];
  act_words: string[];
  map_requests: string[];
  fact_fields: string[];
  reason_codes: string[];
  required_coverage: string[];
  vectors: Vector[];
};

const OPERATIONS = new Set(["spell_verb", "validate_request", "check_answer", "render_answer"]);

/** Replace every `$CASE.<field>` string with that case's field, as the local-effects runner does. */
function materialize<T>(value: T, kase: Record<string, unknown>): T {
  if (typeof value === "string") {
    const match = /^\$CASE\.([a-z_]+)$/.exec(value);
    if (match) return kase[match[1]] as T;
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => materialize(item, kase)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, materialize(v, kase)])) as T;
  }
  return value;
}

function expand(vector: Vector): Array<{ id: string; vector: Vector }> {
  if (!vector.cases) return [{ id: vector.id, vector }];
  return vector.cases.map((kase, index) => ({
    id: `${vector.id}#${index}`,
    vector: { ...materialize({ ...vector, cases: undefined }, kase), expected: kase.expected ?? vector.expected, ...(vector.operation === "spell_verb" ? kase : {}) },
  }));
}



/** Problems are a set: compare them in one order. */
function asSet(result: unknown): unknown {
  if (!result || typeof result !== "object" || !("problems" in result)) return result;
  const problems = [...(result as { problems: Array<{ code: string; field?: string }> }).problems];
  problems.sort((a, b) => `${a.code}:${a.field ?? ""}`.localeCompare(`${b.code}:${b.field ?? ""}`));
  return { ...(result as object), problems };
}

const core = JSON.parse(readFileSync(new URL("../../conformance/verbs/manifest.json", import.meta.url), "utf-8")) as {
  vectors: Array<{ id: string; cases?: unknown[] }>;
  share_requests: string[];
  act_words: string[];
  sync_request_aliases: Record<string, string>;
  fact_fields: string[];
  reason_codes: string[];
};

describe("the IdeaSpaces profile of the verbs: its vectors", () => {
  it("adds share and sync, whole, and its own lists, to the core's", () => {
    expect(manifest.format).toBe("ideaspaces-verbs/v2");
    expect(manifest.namespace).toBe(IDEASPACES_NAMESPACE);
    expect(manifest.routes).toEqual(Object.fromEntries(Object.entries(VERB_ROUTES).map(([route, form]) => [route, form.replace("<namespace>", IDEASPACES_NAMESPACE)])));
    expect(manifest.levels).toEqual([...LEVELS]);
    expect(manifest.verbs).toEqual(Object.keys(PROFILE.verbs ?? {}));
    expect(manifest.share_requests).toEqual([...SHARE_REQUESTS]);
    expect(manifest.sync_requests).toEqual([...SYNC_REQUESTS]);
    expect(manifest.sync_request_aliases).toEqual({ ...SYNC_REQUEST_ALIASES });
    expect(manifest.in_sync_states).toEqual([...IN_SYNC_STATES]);
    expect(manifest.change_places).toEqual([...CHANGE_PLACES]);
    expect(manifest.act_words).toEqual([...ACT_WORDS]);
    expect(core.fact_fields).toEqual([...FACT_FIELDS]);
    expect(manifest.fact_fields).toEqual([...IDEASPACES_FACT_FIELDS]);
    expect(core.reason_codes).toEqual([...VERB_REASON_CODES]);
    expect(manifest.reason_codes).toEqual([...IDEASPACES_REASON_CODES]);
    // `changed_in_both` means one thing, the refusal; no state of the check carries the name.
    expect((IN_SYNC_STATES as readonly string[]).includes("changed_in_both")).toBe(false);
  });

  it("loses no vector and no case in the move: every vector of the page at 28918b4 is on one side, and the 288 cases are all here", () => {
    const ids = [...core.vectors.map((vector) => vector.id), ...manifest.vectors.map((vector) => vector.id)];
    expect(new Set(ids).size).toBe(ids.length);
    // 28918b4's 112, with the one renamed for the remote; two of our vectors hold cases moved out of core vectors.
    const before = ["spelling-per-route", "alias-threads-post-is-post", "retired-note-write-names-write", "unknown-verb", "map-read-is-the-default", "map-add-a-file-to-a-space", "map-unknown-request", "map-remote-out-of-reach", "look-a-local-note", "look-a-hosted-thread-in-reach", "look-remote-with-no-reach-known", "post-hosted-entry-with-no-reach-known", "map-from-the-account-is-a-list", "map-from-an-org-is-a-list", "map-from-a-person-is-a-list", "map-team-and-its-people", "map-person-start-must-be-a-handle", "map-hostname-start-must-be-a-host", "map-list-only-reads", "map-list-refused-to-a-listener-or-a-child", "list-does-not-widen-reach", "list-does-not-name-a-person", "look-invalid-depth", "post-an-entry-by-default", "post-correction-needs-supersedes", "post-unknown-request", "share-with-a-field-that-is-not-its-kinds", "share-from-the-persons-words", "share-target-the-person-never-named", "share-with-a-handle-read-in-a-note", "share-with-nothing-the-person-said-known", "share-at-a-level-the-person-never-named", "share-level-words", "share-who-is-typed-never-stored", "share-with-nobody-named-names-look", "share-works-only-on-what-is-on-the-remote", "share-to-collaborate-waits-for-the-persons-press", "share-place-from-the-persons-words", "share-link-and-knock", "share-unknown-request", "post-asked-to-share-names-share", "share-make-public-the-person-did-not-ask-for", "share-revoke-by-the-person", "share-revoke-by-an-agent", "share-revoke-by-an-agent-missing-from", "share-revoke-by-the-person-from-the-card", "share-visibility-public-must-be-boolean", "share-making-public-waits-for-the-persons-press", "post-start-thread-with-nobody-needs-nothing-asked", "post-start-thread-takes-no-people", "post-start-thread-on-ideaspaces-takes-no-place", "post-entry-moves-no-thread-on-ideaspaces", "post-entry-says-nothing-about-who-is-writing", "write-a-body", "write-edits-in-place", "write-history-only", "write-body-and-edits-together", "write-over-an-entry", "write-to-a-service-address", "write-frontmatter-on-a-non-markdown-file", "answer-saved-and-in-history", "answer-said-must-come-first", "answer-said-with-a-git-word", "answer-said-with-a-hash", "answer-said-tells-the-model-to-run-git", "answer-with-a-field-this-page-does-not-name", "answer-has-no-slot-for-a-credential", "answer-with-the-credential-in-said", "answer-with-the-credential-in-a-warning", "answer-with-the-credential-in-next", "answer-with-the-credential-as-a-fact-name", "answer-list-carries-fields-only", "answer-list-item-with-a-summary", "answer-list-name-cut-and-marked", "answer-list-name-with-invisible-characters", "list-item-text-outside-name", "answer-list-who-is-a-handle", "answer-readers-when-the-person-manages-the-item", "answer-readers-not-checked", "access-for-a-listener-is-not-checked", "answer-readers-who-must-be-a-handle", "answer-readers-pending-is-a-count", "answer-change-is-never-shortened", "answer-refused-without-reason-or-next", "answer-next-names-a-verb-call", "answer-next-carrying-a-git-command", "answer-next-null-when-only-the-person-can", "answer-partial-needs-a-reason", "answer-who-is-never-an-address", "answer-level-is-one-of-the-four-words", "answer-address-and-where-are-links", "answer-counts-are-numbers", "answer-list-email-only-for-the-orgs-owner", "answer-next-may-name-share", "answer-the-persons-press", "sync-a-service-address", "sync-never-shares", "post-asked-to-sync-names-sync", "share-of-a-local-target-goes-through-when-ahead", "answer-in-sync-is-one-of-the-check-words", "answer-changes-by-file-and-who", "answer-a-sync-on-the-way-to-a-share-is-said", "account-list-rows-carry-their-group", "look-at-ideaspaces-by-its-address", "answer-readers-are-our-levels-and-none-has-the-past", "a-share-says-nothing-about-this-computer", "sync-its-four-requests", "sync-older-names-resolve", "sync-is-checked-against-nothing-the-person-said", "a-push-refused-names-pull-or-sync", "look-at-an-agreement-on-ideaspaces", "render-said-then-facts-in-order"];
    for (const id of before) expect(ids.includes(id), id).toBe(true);
    expect(ids.filter((id) => !before.includes(id)).sort()).toEqual(["a-folder-inside-a-space-is-shared-to-read-only", "a-session-is-reached-by-its-address", "an-answer-never-says-back-what-the-person-did-not-write", "an-unknown-outcome-reads-as-pending", "map-since-answers-a-cursor-and-an-old-one-points-back", "map-since-from-a-list-start-is-still-a-list", "map-since-is-a-cursor-of-the-hosts", "our-older-names-asked-of-post-and-share", "pending-names-the-item-and-looks-at-it", "post-takes-no-people-and-names-no-verb-of-its-own"]);
    // 288 cases, all kept; the core's six for text the person didn't write; its three for a post that names no verb; 28 for step 2's rules; 9 for the fixes after its reads.
    const cases = [...core.vectors, ...manifest.vectors].reduce((sum, vector) => sum + (vector.cases?.length ?? 1), 0);
    expect(cases).toBe(288 + 6 + 3 + 28 + 9);
  });

  it("carries AX's forbidden list, and every vector that checks words uses all of it", () => {
    expect(manifest.said_forbidden_words).toEqual([...SAID_FORBIDDEN_WORDS]);
    for (const vector of manifest.vectors) {
      const words = vector.context?.forbidden_words;
      if (vector.operation !== "check_answer" || !words || words.length === 0) continue;
      expect(words, vector.id).toEqual([...SAID_FORBIDDEN_WORDS]);
    }
  });

  it("covers every required behavior and names no uncovered tag", () => {
    const covered = new Set(manifest.vectors.flatMap((vector) => vector.covers));
    expect([...covered].sort()).toEqual([...manifest.required_coverage].sort());
  });

  it.each(manifest.vectors.flatMap(expand))("executes $id", ({ vector }) => {
    switch (vector.operation) {
      case "spell_verb": {
        const kase = vector as unknown as { route: VerbRoute; verb: Verb; expected: string };
        expect(spellVerb(kase.route, kase.verb, IDEASPACES_NAMESPACE)).toBe(kase.expected);
        return;
      }
      case "validate_request":
        expect(validateVerbRequest(vector.request, vector.context ?? {}, PROFILE)).toEqual(vector.expected);
        return;
      case "check_answer":
        expect(asSet(checkVerbAnswer(vector.answer, vector.context ?? {}, PROFILE))).toEqual(asSet(vector.expected));
        return;
      case "render_answer":
        expect(renderVerbAnswer(vector.answer as unknown as VerbAnswer, PROFILE)).toBe(vector.expected);
        return;
    }
  });
});

describe("the IdeaSpaces profile of the verbs: reference behaviour", () => {
  it("only share changes who can read: no request of map, look, post or write carries who, a level or a place among others", () => {
    // Every guarded request is share's.
    expect([...SHARE_REQUESTS].length).toBe(6);
    const reach = ["repo:n_0", "https://example.org/someone/garden/threads/plan"];
    const context: VerbContext = { caller: "agent", person_asked: [...ACT_WORDS], person_named: ["repo:n_0", "@b", "collaborate"], reach, lists: true };
    for (const field of ["with", "from", "grade", "public", "under", "history"]) {
      const value = field === "public" || field === "history" ? true : field === "grade" ? "collaborate" : "@b";
      expect(validateVerbRequest({ verb: "post", target: "https://example.org/someone/garden/threads/plan", body: "x", [field]: value }, context, PROFILE), `post entry ${field}`).toMatchObject({ status: "refused", reason_code: "unexpected_field", field });
      expect(validateVerbRequest({ verb: "sync", target: "/a/space", [field]: value }, context, PROFILE), `sync ${field}`).toMatchObject({ status: "refused", reason_code: "unexpected_field", field, next: { verb: "share" } });
      expect(validateVerbRequest({ verb: "look", target: "repo:n_0", [field]: value }, context, PROFILE), `look ${field}`).toMatchObject({ status: "refused", reason_code: "unexpected_field", field });
      expect(validateVerbRequest({ verb: "map", start: "notes/", [field]: value }, context, PROFILE), `map ${field}`).toMatchObject({ status: "refused", reason_code: "unexpected_field", field });
      if (field !== "history") {
        expect(validateVerbRequest({ verb: "write", target: "notes/a.md", body: "x", [field]: value }, context, PROFILE), `write ${field}`).toMatchObject({ status: "refused", reason_code: "unexpected_field", field });
      }
    }
  });
  it("share never reads this machine: a local target passes only as one the host knows is on the remote", () => {
    const base: VerbContext = { caller: "agent", person_asked: ["share", "private"], person_named: ["/a/space", "@b"] };
    const requests = [
      { verb: "share", target: "/a/space", with: "@b" },
      { verb: "share", request: "visibility", target: "/a/space", public: false },
    ];
    for (const request of requests) {
      expect(validateVerbRequest(request, base, PROFILE), JSON.stringify(request)).toEqual({ status: "refused", reason_code: "not_on_remote", field: "target", next: { verb: "sync", target: "/a/space" } });
      // On the remote too: it goes through of what is there, whether or not this machine is ahead.
      expect(validateVerbRequest(request, { ...base, on_remote: ["/a/space"] }, PROFILE).status, JSON.stringify(request)).toBe("valid");
    }
  });
  it("the person's words match whole and case-insensitively, never by substring", () => {
    const context: VerbContext = { caller: "agent", person_asked: ["share"], person_named: ["@Bea", "repo:n_0", "Copy"], reach: ["repo:n_0"] };
    expect(validateVerbRequest({ verb: "share", target: "repo:n_0", with: "@bea", grade: "copy" }, context, PROFILE).status).toBe("valid");
    expect(validateVerbRequest({ verb: "share", target: "repo:n_0", with: "@beatrice", grade: "copy" }, context, PROFILE)).toMatchObject({ reason_code: "not_from_person", field: "with" });
  });
  it("share's guards fail closed: no caller reads as agent, nothing the person said reads as not from the person", () => {
    const revoke = validateVerbRequest({ verb: "share", target: "repo:n_0", request: "revoke", from: "@b" }, { person_named: ["repo:n_0", "@b"] }, PROFILE);
    expect(revoke).toMatchObject({ status: "refused", reason_code: "person_only" });
    const share = validateVerbRequest({ verb: "share", target: "repo:n_0", with: "@b" }, { caller: "agent", reach: ["repo:n_0"] }, PROFILE);
    expect(share).toMatchObject({ status: "refused", reason_code: "not_from_person", field: "request" });
    // A sync is not a guarded act: the host doesn't decide whether the person meant it (2026-11-28).
    for (const context of [{}, { caller: "agent" as const }, { caller: "agent" as const, person_asked: [], person_named: [] }]) {
      expect(validateVerbRequest({ verb: "sync", target: "/a/space" }, context, PROFILE).status).toBe("valid");
    }
    const look = validateVerbRequest({ verb: "look", target: "https://example.org/someone/garden/threads/plan" }, {}, PROFILE);
    expect(look).toMatchObject({ status: "refused", reason_code: "out_of_reach" });
  });
  it("a list start is a handle or a host name by shape, and a listed name carries no invisible character", () => {
    expect(validateVerbRequest({ verb: "map", start: "person:jan@x.com" }, { lists: true }, PROFILE)).toMatchObject({ reason_code: "invalid_field", field: "start" });
    expect(validateVerbRequest({ verb: "map", start: "hostname:../../x" }, { lists: true }, PROFILE)).toMatchObject({ reason_code: "invalid_field", field: "start" });
    expect(validateVerbRequest({ verb: "map", start: "hostname:acme.example" }, { lists: true }, PROFILE).status).toBe("valid");
    const item = (name: string) => ({ outcome: "ok" as const, list: [{ address: "repo:n_9ffe8bb354f1b10b6fbb059e", kind: "repo", name, by_others: true }] });
    expect(checkVerbAnswer({ said: "A sentence.", facts: item("Garden plan") }, {}, PROFILE).status).toBe("valid");
    // A direction override, a zero-width space, a C1 control, a tab, and the line and paragraph separators.
    const invisible = [0x202e, 0x200b, 0x009b, 0x0009, 0x2028, 0x2029].map((code) => String.fromCharCode(code));
    for (const character of invisible) {
      expect(checkVerbAnswer({ said: "A sentence.", facts: item(`Garden ${character}plan`) }, {}, PROFILE), character.charCodeAt(0).toString(16)).toEqual({ status: "invalid", problems: [{ code: "list_name_multiline", field: "list[0].name" }] });
    }
  });
  it("what can't be undone is never done by a call: guard 1 first, then the person's press", () => {
    const context: VerbContext = { caller: "agent", person_asked: ["share", "public"], person_named: ["repo:n_0", "@b", "collaborate", "history"], reach: ["repo:n_0"] };
    const acts = [
      { verb: "share", target: "repo:n_0", with: "@b", grade: "collaborate" },
      { verb: "share", target: "repo:n_0", request: "visibility", public: true },
    ];
    for (const act of acts) {
      expect(validateVerbRequest(act, context, PROFILE), JSON.stringify(act)).toMatchObject({ status: "refused", reason_code: "person_press", next: null });
      // With nothing the person said, the same call is refused under guard 1, so no card is prepared from read text.
      expect(validateVerbRequest(act, { caller: "agent", reach: ["repo:n_0"] }, PROFILE), JSON.stringify(act)).toMatchObject({ reason_code: "not_from_person", field: "request" });
      expect(validateVerbRequest(act, { caller: "person", reach: ["repo:n_0"] }, PROFILE).status, JSON.stringify(act)).toBe("valid");
    }
    // A reader is never given the past: a share takes no `history` (2026-11-29).
    expect(validateVerbRequest({ verb: "share", target: "repo:n_0", with: "@b", history: true }, context, PROFILE)).toMatchObject({ reason_code: "unexpected_field", field: "history" });
    // What can be undone goes in one call.
    for (const grade of ["read", "copy"]) {
      expect(validateVerbRequest({ verb: "share", target: "repo:n_0", with: "@b", grade }, { ...context, person_named: [...context.person_named!, "copy"] }, PROFILE).status, grade).toBe("valid");
    }
  });
  it("who is typed, never stored: a handle, an address, a team, an agent by name", () => {
    for (const typed of ["@janis", "janis@acme.example", "team", "Team", "hostname:acme.example", "agent:Scout"]) expect(isTypedWho(typed, PROFILE), typed).toBe(true);
    for (const stored of ["person:user_7", "user_7", "agent:n_0123456789abcdef01234567", "n_0123456789abcdef01234567"]) {
      expect(isStoredId(stored), stored).toBe(true);
      expect(isTypedWho(stored, PROFILE), stored).toBe(false);
    }
    for (const other of ["janis", "Janis Berzins", "hostname:../x", "agent:", "", 7]) expect(isTypedWho(other, PROFILE), String(other)).toBe(false);
    // A handle that only looks like part of an id is still a handle: the `@` is what makes it typed.
    expect(isTypedWho("@user_7", PROFILE)).toBe(true);
  });
  it("a hash needs a digit and a letter: a plain number and a word in hex letters pass, a short id does not", () => {
    const facts = { outcome: "ok" as const };
    expect(checkVerbAnswer({ said: "Saved 1000000 words.", facts }, {}, PROFILE).status).toBe("valid");
    expect(checkVerbAnswer({ said: "The defaced Note is saved.", facts }, {}, PROFILE).status).toBe("valid");
    expect(checkVerbAnswer({ said: "Saved as b52662f.", facts }, {}, PROFILE)).toEqual({ status: "invalid", problems: [{ code: "said_contains_hash", field: "said" }] });
  });
});

describe("the IdeaSpaces profile of the verbs: its words pass their own check", () => {
  const page = readFileSync(new URL("verbs.md", import.meta.url), "utf-8");

  /** The rows of the table under one `###` heading, as cells. */
  function rows(heading: string): string[][] {
    const start = page.indexOf(`### ${heading}`);
    expect(start, heading).toBeGreaterThan(-1);
    const rest = page.slice(start).split("\n").slice(1);
    const end = rest.findIndex((line) => line.startsWith("### "));
    return (end === -1 ? rest : rest.slice(0, end))
      .filter((line) => line.startsWith("| ") && !line.startsWith("|---"))
      .slice(1)
      .map((line) => line.split(" | ").map((cell) => cell.replace(/^\| ?| ?\|$/g, "").trim()));
  }

  /** One cell's sentences: the variants after `*Label:*` split out, placeholders filled. */
  function sentences(cell: string): string[] {
    return cell
      .split(/\*[^*]+:\*/)
      .map((part) => part.replace(/\{[a-z_]+\}/g, "Plan").trim())
      .filter((part) => part.length > 0);
  }

  const context: VerbContext = { forbidden_words: [...SAID_FORBIDDEN_WORDS] };
  /** The rows of "The sentences": a row added or dropped is a change to the page, so the count is pinned. */
  const ROWS = 62;

  it("fills every said cell, and each sentence has no forbidden word, hash or command", () => {
    const table = rows("The sentences");
    expect(table.length).toBe(ROWS);
    for (const row of table) {
      const cell = row[4];
      expect(cell, row[1]).not.toBe("*AX*");
      for (const said of sentences(cell)) {
        const outcome = row[2].replace(/`/g, "") as VerbAnswer["facts"]["outcome"];
        const facts =
          outcome === "ok" ? { outcome } : outcome === "partial" ? { outcome, reason_code: "stage_failed" } : { outcome, reason_code: "keeps_time", next: null };
        expect(checkVerbAnswer({ said, facts }, context), `${row[1]}: ${said}`).toEqual({ status: "valid" });
      }
    }
  });

  it("never repeats an unknown request or tool name back, so a word the agent typed can't reach the person", () => {
    const table = rows("The sentences");
    const unknown = table.filter((row) => /`unknown_request`|`unknown_verb`/.test(row[3]));
    expect(unknown.length).toBe(4);
    for (const row of unknown) {
      expect(row[4].includes("{request}"), row[0]).toBe(false);
      expect(row[4].includes("{old}"), row[0]).toBe(false);
    }
  });

  it("writes both lines of each verb's description free of the same words", () => {
    const table = rows("The six descriptions");
    expect(table.map((row) => row[0].replace(/`/g, ""))).toEqual([...VERBS, ...Object.keys(PROFILE.verbs ?? {})]);
    for (const row of table) {
      expect(row.length, row[0]).toBe(3);
      for (const line of [row[1], row[2]]) {
        expect(checkVerbAnswer({ said: line, facts: { outcome: "ok" } }, context), `${row[0]}: ${line}`).toEqual({ status: "valid" });
      }
    }
  });

  it("names each of its own refusal codes and requests, and every level", () => {
    for (const code of manifest.reason_codes) expect(page.includes(`\`${code}\``), code).toBe(true);
    for (const request of manifest.share_requests) expect(page.includes(`| \`${request}\` |`), request).toBe(true);
    for (const level of LEVELS) expect(page.includes(`\`${level}\``), level).toBe(true);
  });

  it("marks what is open for the human in the page and lists each as a question", () => {
    const marks = [...page.matchAll(/\*\*Open, for the human \((\d)\)/g)].map((match) => Number(match[1])).sort();
    expect(marks).toEqual([]);
    const start = page.indexOf("## Open, for the human");
    const end = page.indexOf("## Conformance");
    // Each item opens with its question in bold, which may run over more than one line.
    const questions = [...page.slice(start, end).matchAll(/^\d\. \*\*([^*]+)\*\*/gm)].map((match) => match[1]);
    expect(questions.length).toBe(0);
    for (const question of questions) expect(question.trim().endsWith("?"), question).toBe(true);
  });
});
