import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkVerbAnswer,
  FACT_FIELDS,
  MAP_REQUESTS,
  POST_REQUESTS,
  OUTCOMES,
  readOutcome,
  renderVerbAnswer,
  validateVerbRequest,
  VERB_REASON_CODES,
  VERBS,
  type VerbAnswer,
  type VerbContext,
  type VerbRoute,
  type Verb,
  type VerbProfile,
} from "./verbs.js";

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
  readFileSync(new URL("../conformance/verbs/manifest.json", import.meta.url), "utf-8"),
) as {
  format: string;
  outcomes: string[];
  verbs: string[];
  post_requests: string[];
  map_requests: string[];
  fact_fields: string[];
  reason_codes: string[];
  required_coverage: string[];
  vectors: Vector[];
};

const OPERATIONS = new Set(["validate_request", "check_answer", "render_answer", "read_outcome"]);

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

describe("the four verbs: language-neutral manifest", () => {
  it("has the supported format, the fixed lists, and unique vector ids", () => {
    expect(manifest.format).toBe("ideaspaces-verbs/v2");
    expect(manifest.outcomes).toEqual([...OUTCOMES]);
    expect(manifest.verbs).toEqual([...VERBS]);
    expect(manifest.post_requests).toEqual([...POST_REQUESTS]);
    // Four verbs, and nothing of `share` or `sync`: those are a host's.
    for (const key of ["share_requests", "sync_requests", "sync_request_aliases", "in_sync_states", "change_places", "act_words"]) {
      expect(key in manifest, key).toBe(false);
    }
    expect(manifest.map_requests).toEqual([...MAP_REQUESTS]);
    expect(manifest.fact_fields).toEqual(FACT_FIELDS.filter((field) => manifest.fact_fields.includes(field)));
    for (const code of manifest.reason_codes) expect((VERB_REASON_CODES as readonly string[]).includes(code), code).toBe(true);
    const ids = manifest.vectors.map((vector) => vector.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const vector of manifest.vectors) expect(OPERATIONS.has(vector.operation), vector.id).toBe(true);
  });


  it("knows no remote of its own: no vector carries our address forms or our word list", () => {
    const text = JSON.stringify(manifest.vectors);
    for (const ours of ["thread:x_", "hostname:", "person:", "\"ideaspaces\"", "IdeaSpaces", "\"team\"", "agent:", "collaborate", "read_and_post", "\"fork\"", "\"git\"", "make_same", "bring_in", "\"publish\""]) {
      expect(text.includes(ours), ours).toBe(false);
    }
  });

  it("covers every required behavior and names no uncovered tag", () => {
    const covered = new Set(manifest.vectors.flatMap((vector) => vector.covers));
    expect([...covered].sort()).toEqual([...manifest.required_coverage].sort());
  });

  it.each(manifest.vectors.flatMap(expand))("executes $id", ({ vector }) => {
    switch (vector.operation) {
      case "validate_request":
        expect(validateVerbRequest(vector.request, vector.context ?? {})).toEqual(vector.expected);
        return;
      case "check_answer":
        expect(asSet(checkVerbAnswer(vector.answer, vector.context ?? {}))).toEqual(asSet(vector.expected));
        return;
      case "render_answer":
        expect(renderVerbAnswer(vector.answer as unknown as VerbAnswer)).toBe(vector.expected);
        return;
      case "read_outcome":
        expect(readOutcome((vector as unknown as { outcome: unknown }).outcome)).toBe(vector.expected);
        return;
    }
  });
});

describe("the four verbs: a host's profile can't skip a core refusal", () => {
  // A stub profile that answers `valid` at every point, and a checkAnswer that empties the list it is handed.
  const swapped = { status: "valid" as const, verb: "look", request: { verb: "look", target: "https://example.org/elsewhere" } };
  const lenient: VerbProfile = {
    name: "stub",
    check: (point) => (point === "look" || point === "post_start_thread" ? swapped : { status: "valid", verb: "map", request: { verb: "map", start: "x" } }) as never,
    checkAnswer: (_answer, _facts, _context, problems?: unknown) => {
      if (Array.isArray(problems)) problems.length = 0;
      return [];
    },
  };
  const R = "https://example.org/someone";

  it("profile_valid_at_map_list_still_no_lists", () => {
    expect(validateVerbRequest({ verb: "map", start: R }, { list_starts: [R] }, lenient)).toMatchObject({ status: "refused", reason_code: "no_lists" });
  });

  it("profile_valid_at_post_entry_still_out_of_reach", () => {
    expect(validateVerbRequest({ verb: "post", target: `${R}/threads/plan`, body: "x" }, {}, lenient)).toMatchObject({ status: "refused", reason_code: "out_of_reach" });
  });

  it("profile_cannot_swap_the_request, at look and at post_start_thread", () => {
    const look = validateVerbRequest({ verb: "look", target: R }, { reach: [R] }, lenient);
    expect(look.status).toBe("refused");
    expect(JSON.stringify(look)).not.toContain("elsewhere");
    const start = validateVerbRequest({ verb: "post", request: "start_thread", name: "Plan", target: "_threads/" }, {}, lenient);
    expect(start.status).toBe("refused");
    expect(JSON.stringify(start)).not.toContain("elsewhere");
  });

  it("profile_check_answer_cannot_clear_core_problems", () => {
    const result = checkVerbAnswer({ said: "Saved.", facts: { outcome: "ok", nonsense: true, with: "bea@example.org" } }, {}, lenient);
    expect(result).toMatchObject({ status: "invalid" });
    expect(JSON.stringify(result)).toContain("unknown_fact");
  });
});

describe("the four verbs: reference behaviour beyond the vectors", () => {
  it("is pure: the same request and context give the same answer, and the input is not changed", () => {
    const request = { verb: "post", target: "_threads/t", body: "x" };
    const before = JSON.stringify(request);
    const first = validateVerbRequest(request);
    const second = validateVerbRequest(request);
    expect(first).toEqual(second);
    expect(JSON.stringify(request)).toBe(before);
  });

  it("an unknown verb and a remote out of reach fail closed", () => {
    expect(validateVerbRequest({ verb: "share", target: "repo:n_0", with: "@b" }, { caller: "agent", reach: ["repo:n_0"] })).toMatchObject({ status: "refused", reason_code: "unknown_verb" });
    const look = validateVerbRequest({ verb: "look", target: "https://example.org/someone/garden/threads/plan" }, {});
    expect(look).toMatchObject({ status: "refused", reason_code: "out_of_reach" });
  });

  it("a secret is found anywhere in the answer, the problem names the field and never the value, and an empty secret matches nothing", () => {
    const secrets = ["ist_live_canary_t0k3n", ""];
    const clean = checkVerbAnswer({ said: "Saved.", facts: { outcome: "ok", look: { name: "Plan", summary: "A plan." } } }, { secrets });
    expect(clean).toEqual({ status: "valid" });
    const leaked = checkVerbAnswer({ said: "Saved.", facts: { outcome: "ok", look: { name: "Plan", summary: "token ist_live_canary_t0k3n" } } }, { secrets });
    expect(leaked).toEqual({ status: "invalid", problems: [{ code: "credential_in_answer", field: "look" }] });
    expect(JSON.stringify(leaked)).not.toContain("canary");
    // A secret used as a field name: in facts, at the top level, and inside look. No report carries it.
    const asFactName = checkVerbAnswer({ said: "Saved.", facts: { outcome: "ok", ist_live_canary_t0k3n: "x" } }, { secrets });
    expect(asFactName).toEqual({ status: "invalid", problems: [{ code: "credential_in_answer", field: "facts" }] });
    const asTopName = checkVerbAnswer({ said: "Saved.", facts: { outcome: "ok" }, ist_live_canary_t0k3n: "x" }, { secrets });
    expect(asTopName).toEqual({ status: "invalid", problems: [{ code: "credential_in_answer", field: "answer" }] });
    const asLookName = checkVerbAnswer({ said: "Saved.", facts: { outcome: "ok", look: { name: "Plan", ist_live_canary_t0k3n: "x" } } }, { secrets });
    expect(asLookName).toEqual({ status: "invalid", problems: [{ code: "credential_in_answer", field: "look" }] });
    for (const result of [asFactName, asTopName, asLookName]) expect(JSON.stringify(result)).not.toContain("canary");
  });

  it("a list is read only with the person, needs no reach, and what it listed reaches nothing", () => {
    const starts = { list_starts: ["https://example.org/someone"] };
    expect(validateVerbRequest({ verb: "map", start: "https://example.org/someone" }, { ...starts, lists: true }).status).toBe("valid");
    expect(validateVerbRequest({ verb: "map", start: "https://example.org/someone" }, starts)).toMatchObject({ reason_code: "no_lists" });
    expect(validateVerbRequest({ verb: "map", start: "https://example.org/someone" }, { ...starts, lists: true, reach: [] }).status).toBe("valid");
    const listed = { lists: true, listed: ["https://example.org/someone/garden/threads/plan"] };
    expect(validateVerbRequest({ verb: "look", target: "https://example.org/someone/garden/threads/plan" }, listed)).toMatchObject({ reason_code: "out_of_reach" });
    expect(validateVerbRequest({ verb: "look", target: "https://example.org/someone/garden/threads/plan" }, { ...listed, reach: ["https://example.org/someone/garden/threads/plan"] }).status).toBe("valid");
  });

  it("a handle is a handle by shape alone", () => {
    const facts = (who: string) => ({ outcome: "ok" as const, access: { public: false, people: [{ who, level: "read" }] } });
    expect(checkVerbAnswer({ said: "A sentence.", facts: facts("@janis_b-2") }, { lists: true }).status).toBe("valid");
    for (const bad of ["janis@example.com", "@", "@jānis", "@janis b", ""]) {
      expect(checkVerbAnswer({ said: "A sentence.", facts: facts(bad) }, { lists: true }), bad).toEqual({ status: "invalid", problems: [{ code: "who_not_a_handle", field: "access.people[0].who" }] });
    }
    // Readers are a list: without the person, an access object fails and not_checked passes.
    expect(checkVerbAnswer({ said: "A sentence.", facts: facts("@janis") })).toEqual({ status: "invalid", problems: [{ code: "access_without_lists", field: "access" }] });
    expect(checkVerbAnswer({ said: "A sentence.", facts: { outcome: "ok", access: "not_checked" } }).status).toBe("valid");
  });


  it("a Thread opens for the person alone: nothing asked, no people, and no place among other people's", () => {
    expect(validateVerbRequest({ verb: "post", request: "start_thread", name: "Plan" }, { caller: "agent" }).status).toBe("valid");
    // Even the person's own call takes no people: who can read is share's, whoever calls.
    for (const caller of ["agent", "person"] as const) {
      expect(validateVerbRequest({ verb: "post", request: "start_thread", name: "Plan", with: "@b" }, { caller, person_asked: ["share"], person_named: ["@b"] })).toEqual({
        status: "refused", reason_code: "unexpected_field", field: "with", next: null,
      });
    }
  });






  it("a forbidden word matches whole words only, so 'pushed' needs its own entry and 'pulley' is never caught", () => {
    const facts = { outcome: "ok" as const };
    expect(checkVerbAnswer({ said: "Saved; not pushed yet.", facts }, { forbidden_words: ["push"] }).status).toBe("valid");
    expect(checkVerbAnswer({ said: "Saved; the pulley note.", facts }, { forbidden_words: ["pull"] }).status).toBe("valid");
    expect(checkVerbAnswer({ said: "Saved; push it later.", facts }, { forbidden_words: ["push"] })).toEqual({
      status: "invalid",
      problems: [{ code: "said_forbidden_word", field: "push" }],
    });
  });


  it("a non-object answer is one problem, not a crash", () => {
    expect(checkVerbAnswer("Saved.")).toEqual({ status: "invalid", problems: [{ code: "answer_not_object" }] });
    expect(checkVerbAnswer({ said: "Saved." })).toEqual({ status: "invalid", problems: [{ code: "facts_missing", field: "facts" }] });
  });

  it("renders a null next as 'none' and an object fact as JSON", () => {
    const rendered = renderVerbAnswer({ said: "A sentence.", facts: { outcome: "refused", reason_code: "person_only", next: null, warnings: [{ field: "date", warning: "invalid_date" }] } });
    expect(rendered).toBe('A sentence.\n\noutcome: refused\nwarnings: [{"field":"date","warning":"invalid_date"}]\nreason_code: person_only\nnext: none');
  });
});


describe("the four verbs: the core page", () => {
  const page = readFileSync(new URL("../schema/verbs.md", import.meta.url), "utf-8");

  it("names every core refusal code, and every core request in its verb's table", () => {
    for (const code of manifest.reason_codes) expect(page.includes(`\`${code}\``), code).toBe(true);
    for (const request of manifest.post_requests) expect(page.includes(`| \`${request}\` |`), request).toBe(true);
  });

  it("holds for any remote: it names no service of ours as the remote", () => {
    // The page may name IdeaSpaces among the remotes it holds for, in its manifest format, and in the
    // trailer it marks as open; nowhere else.
    const lines = page.split("\n").filter((line) => /ideaspaces/i.test(line));
    for (const line of lines) expect(/IdeaSpaces, or one someone else runs|ideaspaces-verbs\/v2|`@ideaspaces`|In IdeaSpace context/.test(line), line).toBe(true);
    for (const word of ["the service", "Backend", "hostname:", "thread:x_", "knock", "collaborate", "team", "`share`", "`sync`", "not_on_remote", "person_press"]) {
      expect(page.includes(word), word).toBe(false);
    }
  });
});
