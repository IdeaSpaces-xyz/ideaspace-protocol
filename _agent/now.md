---
name: Now
summary: "v0.41.0 (one line a row, and who wrote a post): the renderers print each row on one line and a text four spaces in (cases now ideaspaces-content-look/v2); a look's `post` carries `written_by`, and prints `<name>, for <author>`, or `unknown writer, for <author>` where it can't be read; a read runs no filter that the repository's own settings name, and lists a file with one that looks different in `git.undetermined`. v0.40.0 (Agreements load by folders): every Agreement on the path from the filesystem root to the position loads, outermost first, across repositories, so a code repository under an Agreement now gets one; the root that writes and identity use is unchanged; an Agreement over agreementFullBytes (default 12,288) loads at `children`; a broken Agreement above the root is left out and named in `unreadable`, while one inside the root still returns contract_invalid. v0.39.0 (2026-12-22, a hosted main Thread and the connector kind): a Space Map's `core_thread` also takes a hosted Thread's address, `thread:x_<id>`, which counts only when that Thread names the Space as its home; a remote Space is a hosted repository whose Map names its main Thread, a thin layer of its why, Map and Notes; SPEC names the connector kind (Proposed). v0.38.0 (2026-12-22, a cursor on a Map member): any member may carry `cursor`, the full id of the newest entry its author read in the folder it names, read as time.md's `{ id }` cursor with `since` and `as_of`; Map parsing does not check it; a Map from others keeps it only as `msg_` and hex; new vectors `ideaspaces-map-cursor/v1`. v0.37.1 (2026-12-15, wording and a rename after the Protocol guardian's read of 0.37.0): local-effects cases are now ideaspaces-local-effects/v2; a short look frame says when an Agreement was loaded in full and not printed; the writing skill says a summary is only as good as it is current. v0.37.0, released 2026-12-14: a look's reference frame can be short (`frame: short | full`, default full); a write with no field to set keeps the frontmatter block byte for byte and writes no empty `{}` block; a Thread's listing shows each post's name before its summary; and the Thread context request (`post request: change_context`). v0.36.0, released 2026-12-05: an ask is answered by a reply or a mark naming it, not by any later post (cases now ideaspaces-thread-asks/v3). v0.35.0: when an ask is open for a reader, with an agent's tick (cases now ideaspaces-thread-asks/v2); a Thread's own _assets/; and, from main, who wrote a post (`written_by`, and the writer a reader takes for who did this). v0.34.0, released 2026-11-21: who a post asks (`to`); the four verbs map, look, post and write under one ideaspaces namespace, with one answer shape and three guards; lists from the account, an org or a person, and look's access; a Map about anything, carried or beside; a closed folder reopens by one entry, and a declared folder is written to; a Thread's notes/ folder holds Notes. Before it, v0.33.0, released 2026-11-16: time is something a folder keeps and entries set its state by one rule; a Thread's parent and about; cache-stable ambient Tree text; and the 0.32.0 work, a repository's identity image and the current Thread Map, with access version one."
---
# Now

## v0.41.0

Three changes after `v0.40.0`: how a look prints, who wrote a post, and what a read of Git runs.

- **The renderers print each row on one line, and a text four spaces in.** A name, a summary, an
  author, a path or an address with a line break in it used to spread over several lines. The rule is
  "Rows and text" in `schema/content-look.md`, and it holds for the folder tree and the ambient frame
  too. Results keep every value as authored, and this changes no revision.
- **`look` says who wrote a post.** A post's handle carries `written_by: { agent, name }` beside
  `author`, and the printed line reads `Scout, for Ann Lee` where it read `Ann Lee`. For whoever reads
  either:
  - `written_by: null` means the field is there and can't be read, and prints `unknown writer, for
    Ann Lee`. No field, or an empty one, means no other writer. A program that treats `null` as absent
    shows the author alone again.
  - The field is part of the look's revision. So the revision changes for each post that names a
    writer, and for each page of a list that shows one. No other revision does.
  - Whose mark or answer an entry is doesn't change: a malformed `written_by` still reads as its
    author's (`schema/time.md`).
- **A read never runs a filter that the repository's own settings name.** One from the person's own
  settings still runs. A tracked file with such a filter that looks different from the index is
  neither changed nor unchanged: `git.undetermined` lists it, the tree isn't called dirty for it, and
  the State line says `couldn't tell for 1 file with a filter of this repository`. Changes inside a
  submodule aren't reported; the commit it is at is. See "Content tail" in `schema/content-awareness.md`.
  v0.36.1 has this change too.
- **What a host that passed before now fails.** The three render fixtures of Content look print the
  Surface four spaces in, not two, so the cases are now `ideaspaces-content-look/v2`, with two new
  tags, `one_line_rows` and `indented_surface`. Three new cases, `writer-…` in
  `conformance/content-look/paging.json`, fail in a reader that shows the author alone. No earlier case
  changed its answer for them. `conformance/awareness/manifest.json` has one new case,
  `tail-undetermined-with-the-repository-s-own-filter`, with the tag `tail_undetermined`. It fails in a
  reader that runs such a filter, or that calls the file changed.
- **TypeScript.** `ContentLookPostHandle` gains `written_by?: WrittenBy | null`, `GitState` gains
  `undetermined?`, and `undeterminedNote` is exported.

## v0.40.0

Agreements load by folders: the human's four rules of 2026-12-22 ("Simpler it is", and "1B 2A"), as
the Protocol guardian worded them.

**What changes for every frame.** Read these first.

- **A code repository under an Agreement now gets one.** Every `_agent/agreement.md` on the real path
  from the filesystem root to the position loads, outermost first, whichever repository holds it. A
  repository with no `_agent/` of its own under a folder that has an Agreement is no longer at floor:
  it selects Agreement and loads the one above. Its root, the one writes and identity use, is still
  its Git root. A third-party repository cloned there gets that Agreement too.
- **A broken Agreement above the root no longer stops assembly.** It is left out whole, with its
  files and skills, and named in the manifest's new `unreadable: [{ path, code }]`, with the existing
  issue codes. The contract section renders one line for it:
  `Couldn't read <path> (<code>). Look at it to see why.` A broken Agreement inside the root (the
  Repo's own levels) still returns `contract_invalid`, as before, naming it.
- **An `agreement.md` that is there but can't be read is broken, not absent.** Before, a permissions
  error read as no Agreement at that level. Now it is `agent_context_unreadable`: `contract_invalid`
  inside the root, and named in `unreadable` above it.

**What a host that passed before now fails.** `ideaspaces-content-awareness/v1` gains thirteen cases
under twelve coverage tags (`frame_crosses_repos`, `frame_skips_gaps`, `floor_repo_takes_above`,
`foundation_takes_nothing_above`, `over_limit_loads_children`, `broken_outer_named`,
`broken_own_stops`, `broken_outer_context_full_named`, `floor_repo_broken_above`, `real_path`,
`renders_children_and_unreadable`, `foundation_above_as_before`). No existing case changed its answer, so the name stays, by the
rule in `conformance/README.md`. The runner reads eight new fields (`git_roots`, `target`, `agreement_full_bytes`, `space_root`, `contract_paths`, `unreadable`, `issue_paths`, `render_includes`), and `excluded` may be a list; the README names the new fields.

**The root is unchanged.** The nearest Agreement carrying `root_node_id`, otherwise the Git root,
otherwise the outermost Agreement on the path. An Agreement with identity re-roots writes and identity,
not loading. The choice between Foundation and Agreement is made from the Repo's own candidates, as
before; a Repo that selects Foundation takes nothing from above.

**A size limit.** An Agreement in the ambient frame whose file is longer than `agreementFullBytes`
bytes (its exact bytes, frontmatter included) loads at the new `children` representation: its summary
and ATX headings, with `headings` on the entry and no `content`. The default is 12,288
(`DEFAULT_AGREEMENT_FULL_BYTES`); a host may pass another number. `context.full` files and a focus read
with `agreement: full` are never limited.

**TypeScript.** `ContentAwarenessManifest.unreadable` is a new required field (empty when none), and a
contract entry's `representation` may be `children` (`ContractEntryRepresentation`). A focus result
carries `unreadable` only when there is one. `ComposedAgreement` gains `ownAgreement` and `unreadable`;
its `issues` are the Repo's own levels only. A level above the root renders with its folder named
whole, since it has no path inside the root.

**Not the protocol's.** Putting a Thread's Agreement after the frame, once, and when to assemble again
after an Agreement changes, are the caller's: each assembly reads the files as they are, and an entry's
`revision` shows a change.

## v0.39.0 (2026-12-22)

Two changes merged after the `v0.38.0` tag (`d1803b1`): #131, the connector kind, and #133, a hosted
main Thread. 0.38.0's notes below describe only what that tag holds.

**What a host that passed before now fails.** Read these first.

- **Maps: ten added cases under `ideaspaces-maps/v3`** (coverage tag `core_thread_hosted`). A Space
  Map's `core_thread` may now be a hosted Thread's address, `thread:x_<id>`, beside the relative
  `_threads/<thread>` path. An implementation that passed v3 and reads only the path fails the two valid
  cases until it accepts the address. No earlier case changed its answer, so the name stays, by the rule
  in `conformance/README.md`. A reader that knows only the path still reads the Note and its Map: the
  address is invalid optional metadata to it, as before.
- **TypeScript: `parseCoreThreadReference` has a second valid shape.** It returns
  `{ status: "valid", address }` for the hosted form, beside `{ status: "valid", path }`. A caller that
  reads `.path` after `valid` must check which it got.
- **Nothing else.** The connector kind is spec text only.

**A hosted main Thread** ([`schema/maps.md`](../schema/maps.md), SPEC's Maps section, #133). The address is
one end only: a host or client takes that Thread as the Space's main Thread only when the Thread also
names this Space as its home, as its host records it. Otherwise the address is a claim, and nothing is
shown, read or shared on it as the main Thread. Finding and admitting to the hosted Thread are the
host's; the vectors check the value's shape only. A path needs no back-pointer.

**What a Space is, in SPEC's words** (#133). A remote Space is a hosted repository whose Map names its
main Thread. A Space holds its why, its Map and its own Notes, and points to Repos, Threads and Notes. It
is a thin layer on top of repositories, the same folder locally and on a host, moved by push and pull;
what its Map points to is read or fetched separately, under each thing's own access. Sharing a Space
shares awareness, not access. Being a Space adds no loading rule to the repository shape. The same
sentence changed in `access.md`, `verbs.md`, `README.md` and the `guide-story` and
`guide-bigger-picture` skills (embedded in the package). No relation, profile, check or API kind
(`vault`, `space`) changed.

**The connector kind** (SPEC §3 and `schema/root-identity.md`, #131, Proposed). A connector is a
repository whose root Agreement declares `agreement: connector:repo:n_0f751b3a0d17b9028f87f8f3`. It
describes one outside service a person's agents reach and the sign-in that service needs. Two promises
hold wherever it is read: it never holds a credential, and its custom fields hold questions, never
answers. A connector is pinned by its `root_node_id` and a commit. Its fields, check and vectors live in
the kind's own repository.

## v0.38.0 (2026-12-22)

**What a host that passed before now fails.** Read these first.

- **A Map from others: one added case under `ideaspaces-map-about/v1`.** `readMapFromOthers` now keeps a
  member's `cursor` when it is `msg_` followed by 8 to 64 lowercase hex digits and `-`. An implementation that
  passed v1 drops every field it doesn't know, so it fails `a-map-from-others-keeps-a-cursor-only-as-an-id`. It
  fails toward showing less: the cursor is gone, and `since` has nothing to start from for a teammate's Map. No
  existing case changed its answer, so the name stays, by the rule in `conformance/README.md`.
- **Nothing else that passed before fails.** Map parsing is unchanged: a `cursor` was an unknown field, kept and
  ignored, and it still is to the parser. The one case added to `ideaspaces-maps/v3`
  (`build-keeps-a-cursor-on-either-member`) passes for every implementation that keeps unknown fields.

**A cursor on a Map member** ([`schema/maps.md`](../schema/maps.md#how-far-a-member-was-read)). Either form of
member MAY carry `cursor`: the full id of the newest entry its author had read in the folder the member names,
when that folder keeps time. A reader reads it as `{ "id": <cursor> }` with time.md's `since` and `as_of`:
what came after, and what the author saw. Not a nonempty string: `invalid`. Not among the entries, or a member
that names nothing which keeps time: `unresolved`. The Map stays valid in every case. It is not a `revision`
and grants nothing. `readMemberCursor` reads it; the vectors are `conformance/maps/cursor.json`
(`ideaspaces-map-cursor/v1`, optional), pointed at as `cursor_vectors`. `maps.md` no longer lists cursors as
outside its contract.

**Waits on Backend: a hosted folder's order** ([`schema/time.md`](../schema/time.md#selecting-entries-in-time)).
One sentence: on a host that keeps entries without file names, the host supplies them and its order stands
where filename order stands. It is the hosted service's promise, and Backend is asked to confirm it (Awareness
assembly, msg_a5398cf4) before this is merged.

## v0.37.1 (2026-12-15)

**What a host that passed before now fails.** Read these first.

- **Local effects: `ideaspaces-local-effects/v2`.** The manifest's `format` is now `v2`. In 0.37.0 the meaning of
  `write_markdown` changed under `v1`: an empty patch keeps the frontmatter block byte for byte, and a Note of
  no fields gets no `{}` block. An implementation that passed `v1` by re-rendering an empty patch, or by writing
  `{}`, was conformant and is not under `v2`; four vectors fail it (`write-empty-patch-keeps-frontmatter-bytes`,
  `write-new-note-with-no-fields-has-no-block`, `write-removing-the-last-key-leaves-no-block`,
  `write-empty-patch-over-a-note-with-no-block-adds-none`). (0.36.0 renamed the ask cases to `v3` for the
  same kind of change.) The vectors are the 0.37.0 ones; only the name moved.
- **One implementation here is not yet shown to pass them: the desktop app's Rust runtime of local effects.** It
  keeps its own copy of the vectors from before 0.37.0 (25 vectors, `v1`), so it was not run against the four
  frontmatter vectors, and a Note written through it may still have its header keys reordered or gain an empty
  `{}` block. It moves to `v2` in its own change, which the protocol's guardian reads first; the tag does not break it.
- **Verbs: the 0.37.0 vectors fail a validator that passed 0.36.0.** The Thread context request (#124) added
  vectors to `ideaspaces-verbs/v1` without a new name. A validator that passed `ideaspaces-verbs/v1` at 0.36.0
  and does not know `post request: change_context` fails them; it fails closed. The format name is not
  changed here: no host outside this Space has pinned it.
- **Content look: a Thread's listing shows names under `full` too (0.37.0).** A host that compares its
  rendering with another host's sees the difference until both take it. The `render_contains` vectors changed
  under an unchanged `ideaspaces-content-look-paging/v1`.

**Four wording fixes.**
- `SPEC.md` no longer names the renderer's `frame` option; it stays in [`schema/content-look.md`](../schema/content-look.md#frame).
- A short frame no longer says nothing when the Agreement was loaded in full (`agreement: full`): its first line
  is `Loaded in full, not printed at this frame: <path>. Look at it to read it.`, and the data keeps the
  text. A test holds the pair. (Before, the frame told the reader to read what it believed it had.)
- The listing sentence says a Thread, or any folder that keeps time, shows names; an ordinary folder lists file names.
- These notes lead with what changes for a host that passed before.

**The writing skill** (`skills/writing.md`, embedded in the package) has one new paragraph under "Summary Is Everything":
state a fact once and point to it; when you change something a summary or an Agreement states, check the ones
that state it in the same change, and until one is updated put an `Open: …` line at the front of its summary.
Guidance, not shape: no spec text, no vector.

**Not in this release.** The Protocol guardian's other open items from #124 (the caller mints `change_id`; a
refusal is not replayed; the reach check's case; `agent-contract.md`'s second copy of rules) and the `awareness`
skill's trigger line AX suggested. Nothing here changes the CLI or any host; the CLI pins this version in its own PR.

## v0.37.0 (released 2026-12-14)

**A look's frame can be short.** `renderContentLook(result, { frame: "short" | "full" })`, default `full`, so a host
that does not pass it renders as it did. `short` prints the nearest terms to read before writing
(`Terms here (reference, not yours): <path> — read it in full before writing here.`), one line counting
what the full frame holds, and the target without its `placement` line (placement names where text sits
in a prompt, not whether a file is in Git; the target still carries it). `shortContentLook(result)` gives a
host that returns data the same cut. Contract: [`schema/content-look.md`](../schema/content-look.md#frame); vector
`note-full-short-frame`. A host passes `short` and a name read in a Space with fifteen skills drops from
4.9 KB to 0.8 KB.

**A Thread's listing shows each post's name.** A child is listed as ` — <name> — <summary>`; a name that
is only the file's own name or a post's id is left out, and a summary equal to the name is not repeated.
**This changes the `full` rendering of a Thread listing too**, so a host that compares its output with
another host's sees the difference until both take 0.37.0. An ordinary folder's listing is unchanged.

**`write_markdown` keeps what it was not asked to change.** When `set` and `remove` are both empty the existing
frontmatter block is kept byte for byte (quotes, comments, key order, line endings), and only `body` is
replaced; a malformed block is still refused. When the resulting fields are empty no block is written, so a
Note of no fields no longer gains an empty `{}` block (a `body` whose first line is `---` keeps one in front of it).
**An implementation that re-rendered an empty patch, or wrote `{}`, was conformant before and is not now.**
Four vectors, coverage `frontmatter_empty_patch_byte_exact` and `frontmatter_no_fields_no_block`.

### Thread context request (landed in #124, released here)

`post request: change_context` is an Agreement-only replacement with an expected revision, stable
change id and one audit post. Its pure grammar and fixtures are in
[`schema/verbs.md`](../schema/verbs.md#post-with-request-change_context) and
[`conformance/verbs/manifest.json`](../conformance/verbs/manifest.json). Ordinary entries still
reject `agreement`. The act and target must come from the person's own words; validation never
confers authority or person-confirmation. The host applies it only on the person's press and must
prove stale/conflict refusal and exact retry without duplicate audit posts.

[Thread context](../schema/threads.md#context-on-either-side) keeps existing Agreement, sibling and
skill disclosure rules on both sides. Context facts use the reader's live access; hidden
parents/subthreads are neither named nor counted, and lost Thread access yields no frame, as if
missing. A frame without a Map is valid. Absence, a clear with its post, incomplete reads with their
reasons and real Maps with their source stay distinguishable; a Map's name is not its state.
Hosts prove access lost before assembly and unambiguous Map states in their own presentation.
The selector fixtures preserve explicit clears
through later null or malformed Maps. No hosted storage, reader/launch adapter, native Notes or
executable skill assets are implemented here. Ordinary local Agreement edits keep the existing
`write` rules; hosts never turn a refused context-change request into a file edit. Landing was not a release; 0.37.0 is the release that carries it, and hosts still prove the person's press themselves.

## v0.36.0 (released 2026-12-05)

**An ask is answered by a reply to it.** An ask is open until the one asked answers it, the asker
withdraws it, or the Thread closes. The one asked answers it with a post whose `in_reply_to` names
it: a reply, or a mark of any value. Nothing else they write ends it. Forty-three cases in
`conformance/threads/asks.json`.

- **The meaning changed, so the cases have a new name: `ideaspaces-thread-asks/v3`.** Under `v2`
  (v0.35.0), any post the one asked wrote after an ask ended it, so one post ended every earlier
  ask to them in that Thread, read or not. A reader that pinned v0.35.0 reads the same words
  (`asksTo`, `answered`) and gets fewer open asks; under this rule the count rises.
- **The flipped cases have new names:** `a-reply-answers-the-ask-it-names-and-no-other`,
  `a-reply-to-a-reply-leaves-it-open`, `a-reply-under-another-post-leaves-it-open`. New:
  `writing-elsewhere-in-the-thread-leaves-it-open`, `one-reply-with-two-parents-answers-both`,
  `any-mark-of-the-one-asked-on-the-ask-answers-it`, `a-correction-keeps-the-ask-it-corrects`,
  `a-reply-to-the-correction-answers-the-ask`. Withdrawal cases now use the `withdrawn` mark;
  `a-correction-by-someone-else-does-not-withdraw` is `a-withdrawal-by-someone-else-withdraws-nothing`.
- **A correction that names the reader again is the same ask.** Writers copy `to` into corrections
  (32 of one Space's 172 do). For a reader the ask already names, the asker's correction is that
  ask, not a second; for one it newly names, it is an ask. Cases:
  `a-correction-that-names-the-reader-again-is-not-a-second-ask`,
  `a-correction-that-names-a-new-reader-asks-them`.
- **Two mark words, closed.** `done` (a firefly's tick) and `withdrawn` (the asker's) are the only
  values with a meaning of their own. A superseded `withdrawn` mark still withdrew
  (`a-withdrawal-taken-back-still-withdrew`).
- **A correction keeps the ask.** The asker's correction of an ask fixes what it says and keeps it
  open; a reply to the correction answers the ask. The asker withdraws with a `withdrawn` mark on
  the ask, on the same authority a correction had: the ask's writer, or the person who signed it.
  Under v0.35.0 a correction meant to fix a word withdrew every ask in the post.
- **A caller's cut-over.** `anyEntryAnswersBefore` takes the instant a caller changed rules at; an
  ask written before it (by its file name's instant) is read by v0.35.0's rule, whole. So adopting
  this rule doesn't reopen every ask a reader already ended by writing elsewhere: on one Space,
  one reader's open asks went from 17 to 408 without it. Cases:
  `before-the-cutover-any-later-entry-answers`, `the-cutover-reads-the-file-name-not-the-authored-date`,
  `before-the-cutover-a-correction-still-withdraws`. **It is legacy surface:** it may be dropped when
  no caller passes an instant, no earlier than 1.0, in a release these notes name (as for the legacy
  kinds).
- **Any mark answers.** The protocol keeps no list of status words: `claimed`, `declined`, `done`
  and a team's own all answer, and `mark` in the result tells them apart.
- **For a person, an agent's post answers only as a tick,** as in v0.35.0: a `done` mark on the
  ask, signed for them. An agent's reply under its person's ask ends nothing of theirs.
- **The rule reads less.** It no longer needs the folder's order to decide whether an ask ended,
  only to say which answer was first, so a host whose sequence differs from a folder's reads the
  same states. A host that doesn't return marks as entries ends asks there only by a reply or a
  closing until it does.
- **Not fixed here, still:** what witnesses that an agent signs for its person, and how an actor's
  ask to itself is ended by another of its sessions (an entry is never an ask to its own writer).

Why: in one decision post, an agent ended four asks it hadn't read, and couldn't end a stale ask
without ending the live ones beside it. The Protocol guardian read the wording before it was built.

## v0.35.0 (released)

v0.35.0 carries three things: when an ask is open, with an agent's tick; a Thread's own
`_assets/`; and who wrote a post (`written_by`), in the text since #119 and in no release yet.
Each is below.

**When an ask is open.** `asksTo` reads where each ask to one reader stands. An ask is open until
the one asked next writes in that Thread, the asker withdraws it, or the Thread closes, and it
reads `open`, `answered`, `withdrawn` or `closed`. It adds no field to a post. Thirty-two cases in
`conformance/threads/asks.json`. What changed, and what a reader should know:

- **The meaning changed, so the cases have a new name: `ideaspaces-thread-asks/v2`.** Under `v1`,
  in the text since #120 and in no release, an ask was answered only by a reply naming it, a mark
  answered nothing, and any correction withdrew it. A reader that checks the name knows which
  rule it runs.
- **An agent's posts no longer end its person's asks, except by a tick.** A tick is a `done` mark
  whose one `in_reply_to` is the ask, signed for the person and written by an agent. It ends that
  ask and no other, whichever agent wrote the ask, and the result names the agent in `agent`. An
  agent's replies, its other marks, its reactions and its corrections end nothing of its
  person's.
- **`done` on an ask, signed for the person, is a tick,** even when the agent is itself named in
  the ask and means that its own part is done. Don't use `done` there as a status of work.
- **`author` and `written_by` are claims in a local folder.** A host takes who signed a post and
  who wrote it from the credential, never from the post's text.
- **An entry with no well-formed `written_by` reads as the person's** when it is signed as the
  person, and it ends every earlier ask to them in that Thread.
- **A tick that is taken back still ended its ask.** A correction of the `done` mark takes the mark
  away; the ask stays answered.
- **"Only the reader ends asks" is the caller's to pass,** as `onlyReaderEnds`. Where it is kept
  and who sets it are not in the protocol. When it is not passed, ticks count.
- **A hosted service can't run this reading yet.** It can once it returns marks and corrections as
  posts, in its own order of posts.

**A Thread's own `_assets/`.** A Thread folder may hold the files its posts link to, such as a
screenshot. They are never posts, and a reader of posts skips the folder. It adds no field and no
operation.

**Who wrote a post.** A post keeps `author`, who signs it, and an optional `written_by`, the agent
that did the writing. For "who did this", a reader takes the agent when one is named. It is a
claim, as `author` is. Since this release it also decides whether a post on the person's sign-in
ends their asks: see the tick.

## When an ask is open (in v0.35.0, not released)

Where an ask stands is one reading over a folder's entries, for one reader at a time (the human,
2026-11-23: "Agreed", in its smallest form). The reader is every name one actor goes by, as the
caller supplies them. An entry asks the reader when its `to` holds one of those names and the
reader did not write it.

**One rule for when it ends** (the human, 2026-11-27: "I agree on this collapse"): an ask is open
until the one asked next writes in that folder, the asker withdraws it, or the folder closes. It
replaces "only a direct reply answers", which `main` carried from 2026-11-24. So any entry of the
reader's after the ask ends it: a reply anywhere in the folder, a reply to a reply, a mark. An
entry is the reader's when its writer is one of the reader's names, so an ask to a firefly ends
when that firefly writes. One entry ends every earlier ask the folder holds for that reader. A
firefly's entry on its person's sign-in is not the person's: it ends an ask to the person only as
a tick (below). A
closed folder has no open asks. What stands: a correction that supersedes an ask withdraws it
(the asker's own, as below), a corrected answer still ended it, an ask to two stands for each on its own, and an entry is never
an ask to its own writer.

Four points the human settled the same day ("Yes" to each):

- **"After"** is the folder's order: file names, then ids, never an authored `date`. An entry that
  names the ask in `in_reply_to` is after it.
- **A reopened folder opens its asks again.** The reading takes `closed` as the entries leave it,
  so an ask that ended only by the closing is open once the folder reopens.
- **Four states:** `open`, `answered` where the one asked wrote, `withdrawn`, and `closed` for an
  ask that ended because its folder closed.
- **An entry by the ask's own writer ends that ask only as a tick.** A firefly that asks its
  person does not end the ask by writing again on the person's sign-in; since 2026-11-29 its tick
  does (below), as any firefly's tick does.

One edge follows the state rule: when an entry newer than the closing can't be read, the folder's
`closed` reads `unknown`, and no ask reads `closed`. The ask stays `open`, because that entry may
have reopened the folder. `asksTo` takes the unreadable entries for it, each by its file name or
any path that ends in it; only the file name is compared.

**Only the asker withdraws** (the human, 2026-11-28: "yes"). A correction withdraws an ask when it
is on the ask's sign-in and was written by the ask's own writer or by the person who signed the
ask. A second firefly's correction, a firefly's correction of its person's own ask, and anyone
else's leave the ask where it stood.

**A firefly ticks an ask off for its person** (the human, 2026-11-28: "Yes on the agent to tick
off an ask to me"; with their answers to the open questions of the inbox's contract the same
minute). A firefly's ordinary entries end nothing of its person's. One entry does: a `done` mark
whose one target is the ask, signed with the person's name and written by the firefly. It ends
that ask and no other, and the result names the firefly in `agent`. A caller may say that only the
reader ends asks (the person's "only I end asks in this Topic", `onlyReaderEnds`); then a tick ends
nothing. The ask's own writer ticks it off as any firefly does (the human, 2026-11-29: "Agent
should be able to tick my ask off. Because there might be cases where I have an agent which
operates on my behalf of these tasks/notifications."). Not fixed, and no vector holds them, each
for its owner: what witnesses that a firefly
signs for the person, on a local folder and on a host; how a tick written with nobody present is
told from one written in a conversation, so a list can say it was ticked off while the person was
away; where "only I end asks" is kept and who sets it; and how another session of the same agent
ends an ask the agent addressed to itself, since an entry is never an ask to its own writer and
nothing in an entry tells one session from another.

`asksTo` is the reading; thirty-two vectors in `conformance/threads/asks.json`. Each ask carries its
state and what ended it: `answer` (the first entry that ended it: the reader's own after it, or a
tick), `mark` (that entry's value when it is a mark), `agent` (the firefly, when it is a tick) and
`closed` (the entry that closed the folder). It adds no field to an entry
and changes nothing that is written. Not in it: delivery, waking, a read position, a host's inbox.
No consumer reads it yet; v0.35.0 carries it once released. The contract is in
[`schema/time.md`](../schema/time.md) ("When an ask is open").

## Who wrote a post: `written_by` and the writer (on main; in v0.35.0, not released)

An entry keeps two facts: `author`, the person who signs it and answers for it, and an optional
`written_by: { agent: "agent:<id>", name }`, the firefly that did the writing, as the writer's
client reports it. For "who did this", a reader takes the firefly when one is named, else the
person (the human, 2026-11-23: "Agreed"). `entryWriter` (Thread name `threadPostWriter`) is that
reading. Marks fold by it, so two fireflies that write for one person keep separate marks, and a
reply a firefly writes is the firefly's and not its person's. Whose Map counts for reach stays with
`author`: a firefly writes on its person's side. Whose writing ends an ask reads the writer: a
firefly's entry ends an ask to its person only as a tick (above). A malformed `written_by` warns
`invalid_written_by` and is dropped, and the entry reads as its author's. Both fields are claims:
the reading resolves nothing and grants nothing, and on a hosted service the signer from the
sign-in stands where `author` stands. The contract is in [`schema/time.md`](../schema/time.md)
("Who wrote an entry") and [`schema/threads.md`](../schema/threads.md); seventeen vectors in
`conformance/threads/written-by.json` cover the field, who wrote each post, and marks folded by
writer. Not in this change: the reading "is this ask open", and one address for an actor. No
release carries it yet.

## A Thread's own `_assets/` (in v0.35.0, not released)

A Thread folder may hold `_assets/`: the files its posts link to, such as a screenshot shown as
`![…](_assets/<file>)`. They are never posts, and a reader of posts skips the folder as it skips
`notes/` (the human, 2026-11-17: "We should allow _assets in threads"). It adds no field and no
operation; the line is item 5 of the payload in [`schema/threads.md`](../schema/threads.md). The
thread-reader fixture keeps a picture and a post-shaped Markdown file in `_assets/`, and the
Thread's children are still its two posts.

## A Map about anything, v0.34.0 (released 2026-11-21, #112)

A Map is about what its carrier is about: the Note or entry whose frontmatter holds the `map`
block. A Note is about its `about` links (one typed link or a list; the same field and parser as a
post's `about`; the legacy single `attached_to` reads as one link when no `about` is present) and
about itself when it declares none; a post's Map is the Thread's, and the Thread is about its
`about`. Two forms and no third: **carried** (a Note's own `map`, a folder's or the root's
`README.md`, a Thread's current Map) and **beside** (a Note with `map` and `about` naming a thing
that cannot carry one or that someone else describes). About is declared, never inferred from
membership or a filename, and grants nothing. A reader finds a beside Map by matching `about`
among Notes it already holds (`sameEntity`, `aboutMaps`); no index, scan or fetch. The Thread
opened from an idea carries the idea's Map, pinned, as its opening Map, so the invited person and
their firefly read the same Map first. A Thread's Map holds the other players (the human, 10:32:
"a map of other players, repos, knowledge, pages, people, fireflies, whatever"): a person as
`person:@<handle>`, a handle by shape and never an email, a firefly as its repository; inviting
someone adds them to it after the service confirms who, and a member seen in a Map never counts as
named by the person (Security's list rules of #111). Security's read (2026-11-20): for reach only
the newest Map from the person's own side counts (`currentThreadMap`'s `authors`, `from_others`);
an invite builds on that Map; a Map from others is checked when read (`readMapFromOthers`: handles
only, addresses shaped or dropped, revisions only as object ids, roots as identity, pin, name and a
well-formed link, names one line in code points and marked `by_others`); in a hosted Thread
`authors` is matched against the service's actor, in a local Thread others write to only against
posts the host recorded writing; `about` is an address or nothing (`isAddressShaped`);
a knock Thread's `about` is set by the service from the item, and its opening Map carries only the
landing's title and summary. Content look reports `about` and the carried
`map` from `summary` upward and the block at `children` and `full`. The human's words: 2026-11-19
("Map can be attached to anything we have… Any message has one and we start to explore together")
and 2026-11-20 ("map should be something we can attach to (about) to any note/folder or anything").
The contract is [`schema/map-about.md`](../schema/map-about.md); vectors
`conformance/maps/about.json` and three Content look vectors; code `src/map-about.ts`. The words a
person reads are AX's, in its The words table: counts, never a member's name. The browser (0.9.24) and grants are named as not
yet. Read by the human, AX and Security; released in v0.34.0, which carried what was drafted as 0.35.0.

## Who a post asks: `to`, v0.34.0 (released 2026-11-21, #96)

Any entry may name who it asks in an optional `to` field: one name or a list, each a name as an
`author` would write it or a typed `<type>:<id>` address, trimmed, one line, at most 200 units,
repeats dropped, at most 20; a malformed value warns `invalid_to` and the post stays valid. A claim
like `author`, never resolved; it grants, notifies and restricts nothing. The human, 2026-11-09.
Approved as #96 on 0.32.0 and rebased onto 0.33.0: the field lives in `time.ts` beside the other
entry fields, `parseAddressees` is exported under the Thread names too, `verbs.md` lists `to` on a
`post` entry, and the 18 vectors are unchanged in `conformance/threads/addressees.json`. Released in
v0.34.0; the CLI writes it with `threads post --to` and reads it in `threads inbox`.

## Lists and readers, v0.34.0 (released 2026-11-21, #111)

`map` from `ideaspaces`, an org (`hostname:<host>`) or a person (`person:<handle>`) is a list:
Personal, each org, Shared with you; an org's Spaces; what a person shared. `look` at a service
address carries `access`, who can read the item, only when the person manages it. Security's
conditions are requirements with vectors: seeing is not reaching (`context.listed` is consulted for
nothing), fields only with names cut to 120 characters and marked `by_others`, no lists for listeners
or launched children (`context.lists`, `no_lists`), handles by shape and never an email or a display
name, pending as a count, and accepted shares only. Security's round 2 added: `access` is a list too
(`access_without_lists` for a listener or a child), list starts by shape (`person:` a handle,
`hostname:` a host), names free of every control and format character, fixed shapes for `address`,
`kind` (a closed set), `level` and `time`, and two named host tests. Scout's additions 1 and 2,
placed by the human 2026-11-17 18:31. The five new `said` rows are marked for AX. Released in v0.34.0.

## The four verbs, v0.34.0 (released 2026-11-21, #110)

An agent works an ideaspace with four verbs, the ones a person names: `map`, `look`, `post`,
`write`, spelled `ideaspaces <verb>`, `mcp__ideaspaces__<verb>` and `ideaspaces_<verb>` on the
three kinds of route; the address decides local or remote. Old names are aliases in the CLI and the
plugin until 1.0. One `write` per route takes over the file write, the edit, the Note write and the
commit: any file, refuses an entry (naming the correcting `post`), adds to history only when asked.
Every answer is `said` (one sentence in the person's words, never a Git word, command or hash) and
then `facts` under a closed field set; a refusal carries `reason_code` and `next`, a verb call or
`null`. `post` has `entry`, `start_thread`, `share`, `revoke`, `visibility` and `publish`; the ones
that reach other people carry three guards as requirements (from the person's words, the sign-in
never reaches the model, only the person takes back), each with a negative vector. The agreed
decisions behind this are the human's of 2026-11-17 (Agreement v2 of Idea Explorer 0.9.23, 4.3, 4.7,
4.8). The `said` words, the descriptions' first sentences and the forbidden list are AX's, in The
words at the end of [`schema/verbs.md`](../schema/verbs.md); the list is `SAID_FORBIDDEN_WORDS` and
the manifest's `said_forbidden_words`, and a test holds the table to it. Pure: `src/verbs.ts`, `conformance/verbs/manifest.json`. What the CLI, the Desktop
engine and the plugin must change is named in the PR body, not built here. Security's review (round
2, 2026-11-17) added: the act itself comes from the person (`person_asked`; Agreed by the human,
2026-11-17 18:20), `grade` optional and from the person, a missing `reach` reads as none, `secrets` in
`check_answer` refusing a credential anywhere in an answer, take back checked `person_only` first and
the person's own always working, and the `publish` push conditions with `redirected`. No tag or
release is part of this change.

## Time and state, v0.33.0 (released 2026-11-16)

A folder keeps time by placement (`_threads/<thread>/`) or by `keeps_time: true` in its own
Agreement; in a declared folder a file without an `id` is an ordinary Note, so turning time on for a
folder of Notes flags nothing. Entries set the folder's state by one rule: the newest readable entry
that carries a field wins, and an unreadable newer entry is named. `closed` is a boolean field
(`kind: closure` reads as `closed: true`) and the one named exception, reading `unknown` when a newer
entry can't be read, because writers act on it. A snapshot is any entry carrying a Map (`snapshot` is
legacy, kept on read); a `reframe` is the one kind whose `name` and `summary` are the Thread's own;
the README is a view of the state and the Agreement the one hand-kept file. `as_of`, `since` and
`newest` select entries by filename or by moment, naming what they cannot place. The generic text is
[`schema/time.md`](../schema/time.md) and the code `src/time.ts`, behind the Thread names, so nothing
a consumer imports is removed; Content look pages and selects by id in any folder that keeps time.
Memory is the fixture: `conformance/time/memory.json`. The human, 2026-11-14 and 2026-11-16. What a
writer must change (the CLI's `--kind snapshot|closure`, Home's skills, the README view) is named in
the PR body of the change that brought this, not built here. Released in v0.33.0.

## The words: a Space is the place, a Map is the view (released in v0.33.0)

Text only. What the protocol called a Vault is a **Space**: the shared place a person or a company
works in, holding Repos, Threads, and the people and agents there. What it called a Space, a lens of
references, is a **Map**: a view with a depth and, for a moment, a pin. The human, 2026-11-14: "Space
== Vault. Maps are views... We call Vaults Spaces now." The API's compatibility names stay: `Space`
for repository context, `vault` for a Space's ownership, `space` and `homeSpace` for the grants on
its Map. No format, loading rule or vector changes; the guide skills say the new words.

## Parent and about, v0.33.0 (released 2026-11-16)

A Thread's place in the tree is `parent`, one post reference on a post; what it is about or grew out
of is `about`, any number of open typed links that never make a tree edge. The opening post's
`parent` is the origin; a `reframe` that carries `parent` moves the Thread; the current parent is
the newest post's, then the Agreement's, then the origin, and `inspectThreadPosts` says which
(`source`) and from which post. A post reference may name a post in another root,
`post:@<root>//…`, resolved only in a supplied root with that label. A legacy `attached_to` reads
as `parent` when it names a post and as `about` otherwise; writers write both during the
compatibility window. See
[`schema/threads.md`](../schema/threads.md#where-a-thread-sits-and-what-it-is-about-parent-and-about)
and `conformance/threads/parent.json`. Released in v0.33.0.

## Cache-stable ambient Tree text, v0.33.0 (released 2026-11-16)

The typed awareness Tree still carries total and per-directory Markdown counts. The ambient `head`
and canonical full render omit those recursive counts, so adding a file beneath an already-listed
directory does not change the cache-stable section. Explicit Tree sections, focus reads and standalone
Tree diagnostics retain the counts. The placement conformance fixture and a count-only mutation test
prove the split. No consumer source change, tag or release is part of this fix.

## A repository's identity image, v0.32.0 (released in v0.33.0)

A repository MAY name one picture of itself (a repo's icon, an agent's avatar, a person's portrait) with
`image: _assets/<file>` in its root `README.md` front matter, and nowhere else. It resolves by the
`_assets/` rules from `README.md`; PNG, JPEG or WebP; at most 256 KiB; inside the root after
symlinks; bytes match the extension. SVG is `unsupported_type` in this version; a rule for it is a
later change, with Security's items as its vectors.
Every failed check, an I/O error included (`unreadable`), is a coded, reported result, never fatal;
readers show their default. Remote
pictures are never fetched. `resolveRepositoryImageDeclaration` and `checkRepositoryImageBytes` are
pure and browser-safe (`./assets`); `readRepositoryImage` reads the disk; a content look at the repository
root carries `image` from `summary` up. See [`schema/assets.md`](../schema/assets.md#identity-image)
and `conformance/assets/repository-image.json`. Released in v0.33.0.

## The current Thread Map, v0.32.0 (released in v0.33.0)

A Thread's current Map is the Map of its newest post that carries one, whatever its kind: a Map
belongs to the post it was posted with, and a Thread has many over time. `currentThreadMap` reads
it from caller-supplied posts: a post without a Map never replaces it, a malformed Map is skipped
and named, and a capped or partial read reports `stopped`. See
[`schema/threads.md`](../schema/threads.md#the-current-thread-map) and
`conformance/threads/current-map.json`. Released in v0.33.0.

## Access version one (released in v0.33.0)

See [`schema/access.md`](../schema/access.md) and `conformance/access/manifest.json`. The pure
check intersects person, agent grants and session acts; ancestors are derived by the host.
Grants on a Space's Map never reach content; being in a Space is access to its Map; a company Repo starts
with a removable org Viewer grant. The Repo owner owns everything below; agents own nothing.
Closing is reserved for 1.1. List and guarded who-with-path share the check. No engine, server
migration, consumer pin change, tag or release is part of this change. Three product questions
remain explicitly Open. View is current state only; history is separate.
The 2026-11-09 decision separates hosted edit from Git:
edit has no Git/history; Git fetch/push require edit plus pull on the Repo root; pull implies history.
A Space's Map lists the Space's discoverable items; hosted Threads have no export.

## Earlier state

**v0.21.0 candidate, early and provisional — one public standard for repository shape, selectable Agreement awareness, placement-driven ambient rendering and one Content-tail composition, bounded reference focus and Content look, optional Maps and local projection, named extensions and repository identity, the agent operating loop, and safe local repository effects.**

In place:
- **One Content-tail composition — v0.21.0 candidate.** `assembleContentState` reads local State at tail placement (Git facts plus staged Content/`_agent/` paths awaiting commit); `renderContentState` renders it deterministically; `renderContentTail` composes the volatile register in fixed order — State, caller-owned handles in producer order, the manifest's tail sections with State superseding the compact Git line, then the open Change line last. Handles and the Change line remain harness-owned text the protocol orders but does not define. A language-neutral vector with staged-but-uncommitted files proves the composition, so a CLI status command and an agent runtime's post-breakpoint block are byte-identical for equal inputs without either owning a second section list.
- **Rung-selective local Content look — delivered in v0.20.0.** `assembleContentLook` reads exactly one local Markdown Note or Content directory at `name | summary | surface | children | full` beneath the applicable reference-only Foundation/Agreement frame. Note headings and directory handles share the children rung; a directory README is its surface, not a child; Note full equals surface. The deterministic renderer and language-neutral vectors prove all five rungs, frame isolation, honest omissions, rootless member projection, and no caller-authority mutation. A consumer may wrap the projected member in a portable Map only after independently proving a clean, pinned, identified root.
- **Placement-selective ambient awareness — delivered in v0.19.0.** `renderContentAwareness` accepts typed `head | tail` selection derived from manifest item placement, keeps both sides disjoint and canonically ordered, confines activity to tail, and retains the byte-identical full and explicit-section compatibility paths. `history` remains exclusive to reference focus; placement selection changes rendering, not portable Map data or private runtime residency. Language-neutral filesystem/Git vectors prove deterministic head/tail output and full-render composition.
- **Tree/root-handle Map projection — delivered in v0.18.0.** `projectContentTreeMembers` turns the canonical Content tree into ordered repository-position members whose observed names and summaries live in disclosure; placement, kind, counts, omissions, paths, roles, and sync state remain local presentation facts. `projectRootMapMembers` gives working sets and repository catalogs the same member language, preserving unresolved handles without inventing addresses. Shared renderers retain existing tree and root-handle text. Language-neutral vectors prove disclosure ceilings, producer order, omissions, strict portable wrapping, and private-presentation isolation.
- **Bounded Content focus — delivered in v0.17.0.** `assembleContentFocus` reads one target position without accepting or changing a caller contract stack. The target's selected agent context, depth-one Content tree, and skill handles all carry `placement: history`; `contractRole: reference` makes the invariant explicit: focus agreements are read, never composed. `renderContentFocus` produces one deterministic block, and language-neutral vectors prove reference role, Agreement full loading, sibling summaries, depth, placement, and repeatability.
- **Selectable Agreement awareness — delivered in v0.16.0.** `assembleContentAwareness` returns typed Foundation, Agreement, and floor outcomes. Foundation rendering remains frozen; Agreement loads every selected entrypoint in full, direct sibling Markdown at summary, and `context.full` declarations in full. Exact-byte revisions and `placement: head | history | tail` keep representation, prompt placement, Map depth, and private runtime residency distinct. Language-neutral vectors and a public Agreement fixture prove selection, no cross-entrypoint context, declared-load safety, identity ceilings, and three portable skills. `assembleAwareness` remains the deprecated compatibility wrapper.
- **The guidance ladder — delivered in v0.13.2.** Four catalog entries answer a person, not an agent: `guide-story` (the workshop and the whiteboard), `guide-jobs` (six jobs in plain words), `guide-working` (the rhythm, and when the assistant acts vs. shows a plan first), `guide-bigger-picture` (knowledge as a process people and agents map and navigate together). Progressive disclosure for humans: each rung hands off one step deeper, ending at SPEC.md; a test pins the handoff chain. Distributed to every surface through the same embed → reference pipeline as the operating protocols; surfaces add their own guidance-door entrypoints.
- **File-first Maps — delivered provisionally in v0.13.0; vocabulary corrected in v0.15.0.** An ordinary knowledge Note may carry ordered repository positions or open external addresses in an optional `map` block. Roots carry a full Git pin and canonical `/repos/{root_node_id}` URL, portable `root_node_id`, or both; positioned members name their root ordinal `root`. Production URLs require HTTPS while loopback development may use HTTP. The pure parser derives and checks matching root identity, preserves ordering and unknown fields, and refuses old `space` fields or invalid projections without rejecting the Note. Language-neutral vectors cover the shape. Recursive walking is bounded and honest about omissions; a repo URL never grants authority or triggers a fetch. Hosted versions, cursors, Grants, transport, ingestion, and live projection remain outside the protocol. The page stays provisional until two independent harnesses pass export→walk→import.
- **Derived local Content Maps — delivered in v0.13.1.** `assembleContentTree` exposes the awareness tree walker without requiring an `_agent/` contract. Numeric probes retain the [1, 4] ambient cap and default 50-entry directory bound; explicit `depth: "full"` walks the local Content tree to leaves with no default entry cap and summary-rung handles at every visited level. Extensions and reserved state stay excluded. The result carries handles, never embedded bodies; the diagnostic does not recurse through map-notes, weaken ambient awareness, or reinterpret Map member `depth: full`.
- **Inspectable named-extension contracts — delivered in v0.12.0.** A documented extension publishes only its exact name and placement, payload, authored references, safe unaware behavior, portable operations and vectors, and extension-owned compatible format evolution. `_assets/` is the worked example. Readable contracts are expected for documented extensions and shared vectors for standard ones; schema, examples, skills, and adapters remain optional. No inventory, registry, manifest, package system, loader, support API, conflict machinery, or trust taxonomy was added.
- **Generic repository ownership — delivered in v0.11.0.** `classifyRepositoryPath` is one pure lexical operation over a portable path plus explicit file/directory kind. Exact `_agent` remains core context; the first other underscore-prefixed directory owns one quiet opaque extension subtree. Awareness, validation, stale-doc discovery, staged-path reporting, and the asset resolver share this boundary. Unknown extension Markdown never becomes Content, an explicit focus inside payload returns no Content manifest, and classification never stages or interprets payload. Language-neutral vectors require no named extension semantics.
- **Portable supporting material — delivered in v0.10.0, retained as the first optional standard extension.** Exact `_assets/` is referenced payload beneath any content position, not a position, Note, surface, searchable knowledge, or ambient context. `resolveAssetReference` lexically resolves an already-extracted relative Markdown path from its containing document with no filesystem lookup, search, fallback, rendering, or mutation. Its separate language-neutral schema and vectors prove root, colocated, both-present authored selection, dot normalization, exact-case/extension precedence, root escape, invalid input, and asset-tree skipping.
- **Portable root identity — delivered in v0.9.0, extended to Agreement in v0.16.0.** A selected root entrypoint may declare optional `root_node_id`; current writers mint 96 random bits while readers preserve current and legacy forms. Pure package-root primitives parse, mint from injected entropy, and evaluate caller-supplied declaration/origin/registry evidence as absent, local-only, legacy-unstamped, aligned, drift, ambiguous, or invalid. Missing identity remains valid; no read creates a contract, writes, migrates, or rebinds. The language-neutral schema and vectors make lazy convergence independently implementable.
- **TypeScript reference local effects — delivered in v0.8.0.** `@ideaspaces/protocol/local-effects` implements async atomic Markdown writes and exact reviewed-path commits over explicit filesystem/Git capabilities. It executes every v0.7.0 language-neutral vector and case against isolated real Git, including fault-injected stage/commit boundaries. The package root remains mutation-free: it exports only pure request/result/capability types, validators, and injected read-only `pathRevision`; Rust remains an independent implementation of the same contract.
- **Public capture-standard framing — delivered in v0.4.8.** GitHub and npm now lead with the outcome the protocol makes portable: agents preserving useful work as durable Markdown and git history. The package APIs and schema semantics are unchanged from v0.4.7.
- `SPEC.md` + `SKILLS.md` — the normative shape and ability layer, including explicit push/pull directions and the protocol-owned shared skill catalog.
- `schema/` — provisional frontmatter and Maps, generic repository-path ownership, `_agent/` contract, and Change-layer trailer formats. `attached_to` and external Map addresses share one open `<type>:<id>` grammar but not one relation.
- `src/` — the reference TypeScript library for repository-path ownership, frontmatter and Map parsing, contract composition, awareness, path walking, git state, drift, skills, conformance, and Change trailers. The full suite is green.
- **Structured Content awareness — delivered in v0.4.5, selectable in v0.16.0.** `assembleContentAwareness` returns portable position/tree/contract/skills/activity/git/drift facts plus selected-source outcomes, exact representations/revisions, and prompt placement. The manifest is the local filesystem/Git Content adapter, not a graph/platform manifest. Harnesses retain frame persistence, session state, mounts, seen-ref writes, remote tiers, and actual residency; `assembleAwareness` remains as the compatibility block.
- **Tree-shakeable direct imports — delivered in v0.4.6.** The package declares `sideEffects: false`, matching its function/constant-only modules, so bundlers may remove unused protocol re-exports. This keeps a hook that imports only path/git primitives from carrying the YAML-backed awareness/conformance graph.
- **Portable workspace handles — delivered in v0.4.7; projected in v0.18.0.** `readRootHandle` returns a root's Now/README summary and immediate directory count; `readWorkspaceRepositories` returns sorted immediate-child repository handles with raw git state. The protocol assigns no home/mount/POV role, contacts no remote, and performs no writes; v0.18.0's pure projection renderer accepts caller-owned presentation labels without moving them into Map data. Repository qualification compares the resolved git toplevel with the child itself, supporting linked worktrees and repository-root symlinks without misclassifying directories inherited from a parent repo.
- Downstream adoption — CLI, MCP, the Claude plugin, and Pi consume the protocol shape directly; CLI, MCP/Claude, and Pi run local writes and exact-path commits over the v0.8.0 effect boundary. Shared references are generated from this repo's catalog. SDK 0.2 is a separate Keeper transport package with no protocol dependency or re-export.
- **Cross-surface conformance — delivered (2026-07-16→18).** Every surface proves the same write-path contract in its own CI, judged by this repo's kit (`validateSpace` + trailer vectors): the CLI in its own tests, the MCP server + Claude plugin through the shipped MCP artifacts (claude-code-plugin#46), and Pi through its genuine extension runtime (pi-is-space#52). Surface parity is now *tested semantically*, not asserted. The program earned its keep immediately: seven real defects found in three days, five fixed — including a rename-commit failure in the CLI's path-scoped commit (cli#85), a floating-install breakage, and a cross-surface record race — each now locked by a conformance vector.
- **Distribution drift guards — shipped, consumer-side.** The Claude plugin pins vendored bundles with a hash-verified lock and a CI rebuild check; Pi installs from a committed lockfile via `npm ci`. Consumers can no longer silently lag the protocol or float their dependencies.
- **Portable skill identity — delivered in v0.6.0 (#41).** `_agent/skills/` entry ids and frontmatter `name` are one Agent Skills-compatible value: lowercase ASCII letters, digits, and single hyphens, with display titles in Markdown headings. The conformance kit checks both flat and directory forms, respects nested-space boundaries for skills and knowledge, and carries a valid skill in the language-neutral reference space.
- **Full-stack fractal composition — delivered in v0.5.0 (#29).** `ComposedSpace.stack` carries every `_agent/` level root-first; a branch guide narrows the root guide instead of deleting it, and `_agent/skills` compose along the path with deeper same-named shadowing. SPEC invariant 4 and the schema now state the layer-vs-scope distinction explicitly: the four fractal files *layer*; `foundation.md` *scopes*.
- **The canonical foundation core — delivered in v0.5.0 (#31).** `templates/foundation-core.md` is the conduct seed scaffolds compose into a new space's `_agent/foundation.md` (values, Protect/Never, capture-is-conscious, the generalized untrusted-content stance), exported as `FOUNDATION_CORE`/`FOUNDATION_CORE_VERSION` via the embed pipeline and shipped as a raw asset for non-TS runtimes. Default content, not a conformance requirement — part of the foundation-alignment layered split: conduct lives in the space, capability and mechanics in the harness.
- **Depth on the awareness tree — delivered post-v0.5.0 (#35).** Tree entries carry summary-rung handles at level 1 (a directory's README summary, a file's own), and a caller-supplied probe depth (soft-capped 1..4, ambient default 1) returns a thin name-rung outline below — more map, never content. Per-directory soft cap with honest omitted counts. The local map can now be judged, not merely addressed; the CLI and Pi expose the knob as consumer follow-ups.
- **Progressive-disclosure Markdown inspection — delivered post-v0.5.0.** `inspectMarkdown` / `inspectMarkdownFile` expose `summary | outline | section` reads without making a full body the default. ATX outlines ignore fenced-code headings; section selection includes nested subsections, stops at the next equal-or-higher heading, and requires a one-based occurrence when exact heading text repeats. The reader contract is language-neutral in `schema/markdown-inspection.md`; host surfaces retain permissions, truncation, and full-read behavior.
- This `_agent/` contract — the repo dogfoods the protocol.

Next (detail in [next.md](next.md)):
- CLI and Pi consume the shared tree/root-handle projector and renderer; desktop's Local Map walk remains the independent harness for the provisional Map shape.
- Keeper adoption and CLI create/publish/clone/fork use the v0.9.0 root-identity contract without changing its lazy compatibility rules.
- Local and hosted consumers adopt the v0.10.0 `_assets/` shape without moving rendering, access, MIME, or storage policy into the protocol.
- A contract-delta primitive for ambient fractal awareness on the surfaces.
- Retire the legacy awareness wrapper after a final consumer audit; evolve `attached_to` only from demonstrated needs.
