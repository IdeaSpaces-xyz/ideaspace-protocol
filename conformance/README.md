# conformance/

Makes "conforms to the protocol" testable rather than aspirational.

- **`access/manifest.json`** — canonical levels on all seven targets, independent switches, org and Space grants, legacy names, bounded sharing, agent intersection, company Editor sharing, public choices, supplied-fact fork/pull restrictions, no Thread copying and owner-only Conversation exclusions. Expressibility and pure set semantics, not a deployed authorization test.

- **`extensions/manifest.json`** — language-neutral vectors for the base repository-path classifier: explicit file/directory target kind, exact core naming, first-owner precedence, reserved Git state, invalid portable input, and quiet opacity for unknown extensions. No vector requires the semantics of `_assets` or another named extension.

- **`assets/manifest.json`** — language-neutral vectors for exact `_assets/` recognition, pure relative resolution from the containing Markdown file, explicit authored selection when root and nested folders coexist, normalization and root escape, and repository-validator skipping. No vector depends on Markdown parsing, filesystem discovery, rendering, or platform storage.

- **`assets/repository-image.json`** — language-neutral vectors for a repository's identity image: the lexical declaration check (valid, outside the root, not in `_assets/`, a URL, an unsupported type, not a string, absent), the on-disk checks against small file trees (valid, missing, a symlink out of the root, too large, bytes that aren't the extension's type), and an `.svg`, which is unsupported in this version. Every problem is a result, never a failure of the repository.

- **`local-effects/manifest.json`** — language-neutral request/result vectors for safe Markdown writes, per-path revision CAS, exact-path commits, frontmatter preservation, ignore/symlink boundaries, bystander preservation, explicit identity, and honest partial failures. Rust, TypeScript, or another runtime materializes and judges the same data; the manifest contains no language-specific API shape. The TypeScript reference suite executes every vector and case against isolated real Git repositories through the public effect subpath, with injected stage/commit failures.

- **`root-identity/manifest.json`** — language-neutral vectors for optional Space identity: current and legacy reads, deterministic 96-bit generation, absent/local-only/legacy-unstamped/aligned states, and refusal to select an ID from drift, ambiguity, or malformed evidence.

- **`awareness/manifest.json`** — language-neutral filesystem/Git vectors for Foundation-only, Agreement-only, explicit selection, choice-required and unavailable results, floor orientation, declared full loading, unselected-entrypoint absence, exact revisions, deterministic disjoint head/tail rendering with activity only in tail, Content-tail composition (State first and superseding the compact Git line, handles in producer order, Change line last), and a depth-one focus whose target contract remains reference context. Its Agreement-walk cases (0.40.0) nest Git roots (`git_roots`), aim at a position below the vector root (`target`), pass `agreement_full_bytes`, and expect the root (`space_root`), every contract entry's path (`contract_paths`), the levels left out (`unreadable`), the paths of a `contract_invalid` (`issue_paths`) and render text (`render_includes`), all relative to the vector root. The walk goes to the filesystem root, so the cases assume no `_agent/agreement.md` above the temporary directory they are made in.

- **`content-look/manifest.json`** — language-neutral vectors for reading exactly one local Note or Content directory at each canonical Map rung beneath a reference-only frame. They prove Note/directory semantics, history placement, rootless projection, README/children separation, honest omissions, neutral frame selection, deterministic rendering, and non-Content refusal against `reference-look/`. The `note-full-short-frame` vector proves the `frame: short` rendering (nearest terms, no `placement` line, same revision). `content-look/paging.json` adds Thread and directory paging, one post by full or eight-hex id, and each post's own `post: { id, kind, author? }` on its handle and its target, in the manifest and the render.

- **`connector/manifest.json`** — language-neutral vectors for the Connector kind (`schema/connector.md`), format `ideaspaces-connector/v1`: `check.json` runs `check_connector` on a connector's files as text (fields, levels, custom fields, secret shapes named never repeated, a YAML alias never expanded, the kind version, `get`, `sign_in` and `run` with their modes, and whether each is usable or why not), `compare_connector_pins` (what changed and whether it waits for a yes), `yes_covers` (what a host can newly do that an earlier yes doesn't cover), `build_ref_matches` (which build a publisher's declared `ref` covers) and `place_to_say`. It holds the codes and lists a check uses as data. Moved from the kind repository's `check/vectors.json` at 29adba4, unchanged, with 85 vectors added.
- **`time/manifest.json`** — language-neutral vectors for a folder that keeps time (`schema/time.md`): `state.json` for the one state rule (`closed` as a field, `kind: closure` as its legacy form, reopening, the `unknown` exception when a newer entry is unreadable, a snapshot as any entry carrying a Map, a `reframe`'s `name` and `summary`, `correction`/`supersedes` as superseded ids) and the `as_of`/`since`/`newest` selections by entry and by moment; `memory.json` for a memory-shaped folder declared with `keeps_time: true` (add, supersede, as of, since, each one call; files without an `id` listed as Notes with no diagnostic; the declaration's valid and invalid forms, where only the boolean `true` keeps time and reporting `invalid_keeps_time` for any other value is a MAY that the reference implementation exercises). The runner also executes every `conformance/threads/` vector through the time operations unchanged, and again with its paths moved out of `_threads/` into a declared folder, as the manifest's `threads_vectors` rule requires.

- **`thread-reader/manifest.json`** — language-neutral five-rung matrix for a standard `_threads/` folder, its README and post, and `_agent/` file/directory in `reference-thread-reader/`. The TypeScript runner verifies reference-only focus on folder, README, post and agent file, direct post handles with an honest full-rung cap, and opaque `_assets/` refusal. This is a named-extension reader claim, not ambient base Content loading or a pinned-Map resolver test.

- **`verbs/manifest.json`** — language-neutral vectors for the four verbs (`schema/verbs.md`), over two pure operations: `validate_request` (the spelling per route, aliases and retired names, each verb's and each `post` kind's fields, an unknown request refused, `write` refusing an entry with the correcting `post` as `next` and refusing a service address, and the three guards with their negative cases: a target or recipient the person never named, nothing the person said known, take back by an agent) and `check_answer` (`said` first and free of Git words, hashes and commands, the closed fact set with no slot for a credential or a private path, a full `change`, a refusal's `reason_code` and `next` as a verb call or `null`; lists and `access`: a list needs `context.lists` and no reach, what it listed widens nothing, items carry the allowed fields only with names cut and marked as others', and a `who` is a handle by shape, never an email or a display name). The `said` strings are AX's sentences from `schema/verbs.md`'s The words, and `said_forbidden_words` is AX's list, which every vector that checks words uses; the vectors check shape and the list, not the wording of each sentence.

- **`maps/manifest.json`** — language-neutral parse/build vectors for the provisional `map` block: pinned repository positions (including exact `_agent/` file and directory members, but not opaque extensions or escaping paths) and rootless external addresses, canonical HTTPS and loopback-development repo URLs, matching root identities, all five ceilings, observed name/summary distinct from curator annotations, optional root names, position-address parse/format round-trip and resolution against a Map (added in `ideaspaces-maps/v3`; a tool that claimed v2 must now pass these too; in a resolve vector's `context.defaultNames`, `null` means no default name is known for that root), retired-field refusal, unknown types/fields, and graceful invalid-block refusal. Parse-only readers parse both `parse` and `build` inputs; constructors additionally build the `build` inputs and parse valid output back equal. These are pure representation checks, not remote-availability or authorization tests.

- **`maps/about.json`** — language-neutral vectors for a Map about anything (`schema/map-about.md`), pointed at from the Maps manifest as `about_vectors`: `parse_about` (one link, a list, an empty list, a page's URL, the legacy `attached_to` as one link, the new field winning even when malformed, invalid links dropped with a warning, a field with no valid link reading as absent and never as self), `same_entity` (identity form, the reader's own root resolved only when known, a Map root name resolved with its Map, type and value compared as written, no URL normalizing) and `about_maps` (an entity's own Map in its Note, a folder's or the root's README; Maps beside a Note, a file, a page, a hosted Thread; a member that is not an about; a malformed Map skipped by name; another root never matched; a Note without a Map never a hit). Pure representation checks over supplied Notes: no index, scan, fetch or authorization.

- **`maps/cursor.json`** — language-neutral vectors for a Map member's `cursor` (`schema/maps.md`, How far a member was read), format `ideaspaces-map-cursor/v1`, pointed at from the Maps manifest as `cursor_vectors`: each parses a Map that stays valid with the cursor kept as written, reads the member's cursor (`ok` as `{ id }`, or `invalid` when it is not a nonempty string), and selects `since` and `as_of` by it over the supplied entries of the folder the member names: a position and a hosted Thread address, an unresolved id, a member that names nothing which keeps time (no entries, so `unresolved`), and an eight-hex shorthand that is not matched. Optional beside the Map parsing vectors: a claimant of `ideaspaces-maps/v3` owes them nothing.

- **`map-projection/manifest.json`** — language-neutral vectors for projecting bounded Content trees and thin root handles into ordered Map members. They prove summary/name ceilings, observed disclosure, deterministic producer order, honest omissions, strict portable wrapping, existing-address and unresolved-root behavior, private-presentation isolation, and shared root rendering.

- **`reference-space/`** — a small, known-good Foundation ideaspace: a root
  `_agent/` five-file contract, a portable flat-form `_agent/skills/` entry,
  READMEs along a path, a Note with valid Layer-1+2 frontmatter, a recognized
  `_assets/` tree containing deliberately malformed Markdown payload, a `projects/`
  branch with a partial `_agent/` (fractal composition), and an unknown
  `_scratch/` extension (quiet opaque payload). Validating it yields zero
  `error`-level issues.

- **`validateSpace(root)`** — shipped from the reference library
  ([`../src/conformance.ts`](../src/conformance.ts), exported from the package
  root). It checks a directory against [`../SPEC.md`](../SPEC.md)'s Conformance
  section and [`../schema/agent-contract.md`](../schema/agent-contract.md):

  - **error** — an `_agent/skills/` entry id or frontmatter `name` is not a portable Agent Skills id, or the two do not match.
  - **error** — malformed root entrypoint frontmatter, unsafe `context.full`, conflicting Foundation/Agreement identities, or a declared `root_node_id` outside the current/legacy forms; missing identity remains valid.
  - **error** — knowledge `.md` frontmatter that is malformed or violates the
    [`../schema/frontmatter.schema.json`](../schema/frontmatter.schema.json) key
    constraints (`name`/`summary` strings, `tags` a string array, `attached_to` a
    single string matching the schema pattern). The schema is *read at runtime*,
    not bundled with a validator dependency.
  - **warn** — Foundation-only drift signals for named-but-absent `guide.md`, `purpose.md`, and
    `now.md`. Unknown underscore-prefixed extensions are skipped quietly; their name alone is not
    drift. Absent entrypoints are valid floor state, not drift.

  Validation stops at a descendant `_agent/foundation.md` or an Agreement carrying valid
  `root_node_id`: that boundary starts another Space, whose knowledge and skills are validated from
  its own root.

  It dogfoods the library (`readContract`, Agreement composition, and
  `inspectFrontmatterSyntax`) and adds no new runtime dependencies. A plain Markdown folder is valid
  at the floor; when `_agent/` exists, both offered entrypoints are validated without selecting
  authority. Returns `{ ok, issues, notesChecked }`; `ok` is true when there are no `error`-level
  issues.

- **`reference-agreement/`** — a self-contained public Agreement fixture with identity, one declared
  full sibling, and three portable skills. It proves that Agreement can re-root inside another Git
  checkout without importing the containing repository's Foundation frame.

- **`reference-look/`** — a dual-entrypoint fixture with one Note and one directory surface. Content
  look vectors select Agreement explicitly and prove that Foundation never contaminates the result.

- **`reference-thread-reader/`** — a small git-initialized-by-the-runner fixture with a root and Thread Agreement, curated README, two dated posts, and an opaque asset. Its Markdown is portable fixture data; no workspace-private paths or external services are needed.

```ts
import { validateSpace } from "@ideaspaces/protocol";

const report = await validateSpace("./conformance/reference-space");
console.log(report.ok); // true
```

The same kit doubles as the test that an implementation (the TS reference
lib here, or another language/runtime) actually conforms. Base extension-boundary, assets,
root-identity, Content-awareness, and local-effect conformance are distinct claims: every repository
reader executes the extension-boundary vectors without knowing named extension semantics; an assets
implementation also executes the assets vectors; identity absence remains valid for an ordinary
reader; an identity implementation executes the root-identity vectors; a connector reader executes the connector vectors, and
is optional as an assets reader is; an awareness implementation
executes both selectable-frame and reference-focus vectors; a provisional Map reader executes the Map vectors without
adding a repository-validation gate; a local Map projector additionally executes every map-projection
coverage tag; and an effect implementation executes every local-effect manifest coverage tag.

A format keeps its name when a case or a required coverage tag is added, and gets a new name when an existing case's expected answer changes (0.36.0 renamed the ask cases to `v3`; 0.37.1 renamed local effects to `v2`). Two formats changed answers in 0.37.0 without a new name, `ideaspaces-verbs/v1` and `ideaspaces-content-look-paging/v1`; `_agent/now.md` says what each now fails, and they are the exception, not the rule.
