# The four verbs: map, look, write, post

> Language-neutral contract for the four verbs an agent works an ideaspace with: what each does on
> this machine and on a remote, the shape of every answer (one sentence first, then the facts as
> named fields), the refusal that names the next call, the guard on every answer, the rules for
> lists, and where the verbs write history. It holds for any remote: a plain Git remote, GitHub,
> IdeaSpaces, or one someone else runs. **Provisional; changed after v0.34.0 and not yet released.**
> Deciding who can read and keeping this machine and a remote the same are a host's own verbs, in
> its profile, never this page.

This page fixes **how an act is asked for and how it is answered**. It is pure shape: no transport,
no sign-in, no API client, no route of any remote. What a remote does is that remote's contract; what Git does with a write is [`local-effects.md`](local-effects.md). A host that
offers these verbs conforms when its requests and answers reduce to the grammar here and it passes
[`../conformance/verbs/manifest.json`](../conformance/verbs/manifest.json).

## Why four

A person names these acts, and an agent uses the same ones, so that the two understand each other
while the agent still works in Git underneath. All four work with **what is there**: none decides who
can read, and none moves anything between this machine and a remote. A host that offers those acts
adds verbs of its own for them (the human, 2026-11-29: "Share is service specific so that is CLI part
and it shouldn't be in protocol"; "yes, we should move sync and share out").

| Verb | The act | On this machine | On a remote |
|---|---|---|---|
| **`map`** | what is where | the Content tree of a folder, a curated Map's members, a Thread tree; adding to or taking from a Map | what the host lists of the remote: always a **list** (below) |
| **`look`** | read one thing at a depth | one Note, folder, Thread, post or `_agent/` file at `name`, `summary`, `surface`, `children` or `full` ([`content-look.md`](content-look.md)), a Map address at its pin | one item at the same five rungs, by its address, and who can read it as the host says |
| **`write`** | change what is on this machine, and add it to history when asked | create or edit any file the conversation may write; add named paths to history | refused: `local_only`, and the answer names `post` |
| **`post`** | change what is there | one immutable entry in a Thread or a declared folder ([`time.md`](time.md)), added to history on its own; opening a Thread | an entry in a Thread on the remote; a Thread of the person's own |

**None of the four changes who can read.** A request that would (people on a Thread `post` opens) is
refused; its `next` is the host's call for it when the host's profile has one, and `null` when it
has none: a core that knows no such verb names none.

The verb is chosen by the act, and the **address decides local or remote**. One `look` reads a local
Note and one on a remote; one `post` adds a local entry and one on a remote. An agent keeps two
distinctions: what leaves this machine, and who can read it.

Session levers (launching another agent, listeners, moving a conversation, signing in) act on
sessions, not content, and are outside this page. No verb changes a handle, a name or what an
identity signs in with: that is the person's own step.

## The namespace

A host spells the four verbs under **one namespace of its own**, the same on every route it serves:
`<namespace> <verb>` in a terminal, server `<namespace>` with tool `<verb>` over MCP,
`<namespace>_<verb>` in a flat tool list. A route MUST NOT prefix inside the namespace, and MUST NOT
offer a second tool named `write` beside the verb. Every guard keyed on a tool's name is keyed on
the verb, so an alias meets the same guard as the verb, and a host can allow a verb, ask on it or
leave it out by its name.

**Old names** a host keeps are **aliases** of the verb they fold under: an alias takes the same
request and gives the same answer; a **retired** name answers one refusal, `retired_name`, whose
`next` is the verb call. Which names a host keeps is its own catalog's (`context.aliases`,
`context.retired`), not this page's.

## Requests

A request is one JSON object. `verb` names the verb (or an alias or retired name the host's catalog
maps), and the other fields are the verb's. An address is one of three forms, told apart by shape:

- a **local path**, absolute or relative to the conversation's folder;
- a **Map address**, `@<root>//<position>` or `//<position>` ([`maps.md`](maps.md)), read at its
  pin when the Map carries one;
- a **remote address**: an `https://` link, or `repo:n_…` (a root's own id,
  [`root-identity.md`](root-identity.md)), or another form the host's remote names its items by.
  **An address shaped `<type>:<id>` is never read as a local path:** it is a remote address, and a
  host that doesn't name items that way refuses it `out_of_reach`. Which addresses a conversation may name is the host's **reach** (its Thread, its launch Map's
  members, ids the person gave, and what its own act made for the person); an address outside it is
  refused `out_of_reach`.

**A session is reached the same way.** A conversation a host keeps is an environment like a folder
or a Thread: `map` and `look` take the address its host gives it (for example `conversation:<id>`),
in the grammar above, with no new form. **A session's words are its owner's: a host answers another
agent only what the person has granted, never its turns, and holds that in its own code, not in its
type. Its address is one the host's profile declares, so reach holds for it.** What else it answers,
and what it refuses, is its type's.

**Who is writing.** A request never says who is writing: the host writes that, from what it
witnessed.

### `map`

```json
{ "verb": "map", "start": "notes/", "depth": "summary" }
```

| Field | Shape | Meaning |
|---|---|---|
| `start` | address | where to map from. A start the host lists the remote from is a **list** (below). At any other entity, `read` gives its **about-Map** ([`map-about.md`](map-about.md)) |
| `request` | `read` (default), `create`, `add`, `remove` | read is what is there; the others change a curated Map |
| `depth` | one of the five rungs | a ceiling for the handles returned; default `summary` |
| `kind`, `query` | string | optional filters on what is listed |
| `since` | the host's cursor | `read` only: what moved after that cursor ([below](#since-what-moved)) |
| `name`, `summary` | string | `create` only: the new Map's own |
| `member` | address, or a position member as [`maps.md`](maps.md) defines it | `add` only |
| `member_index` | non-negative integer | `remove` only |
| `if_match` | string | `add`/`remove`: the Map file's revision the caller last read |

A member added to a Map that others read gives nobody access: it shows them the name and summary its
author wrote, and opens nothing.

#### `since`: what moved

`map` with `since` answers **what moved** after a cursor. **`since` is answered where the
environment's type says time is kept, and refused otherwise** (`not_here`, `next` the same `map`
without `since`). The cursor is the host's: an opaque token the agent only gives back, compared for
equality and never parsed. It says nothing about what the reader can't read, is bound to the start
and the caller, and never widens what the request names. On something that keeps time it may be [`time.md`](time.md)'s own cursor.
**Every `map` read where the type keeps time carries `facts.cursor`,** the one to ask from next
time: the first cursor comes from a plain `map`, and so does a fresh one after `cursor_expired`. It is
not `page.nextCursor`, which pages one answer; `cursor` is where what moved is asked from. **The host
mints it as one token,** with no whitespace and at most 256 characters, and the check refuses any
other. A cursor the host can't answer from is refused `cursor_expired`, with `next` the same `map`
without `since`; it is never answered in part as if whole. **A list start is still a list:** `map` with
`since` from one is read only with the person, as Lists rule 3 says, so asking again is never a way
round it.

### `look`

```json
{ "verb": "look", "target": "@home//_threads/2026-11-17-v23/README.md", "depth": "children" }
```

The fields are [`content-look.md`](content-look.md)'s: `target`, `depth`, `agreement`, `limit`,
`order`, `since`, `post`. `look` never writes.

**A look at something on a remote** names it by its address, never by a path on this machine. Its
`facts.look` is the local representation with these differences, and nothing in it is made up:

| Field | A local look | A look at a remote |
|---|---|---|
| where | `path`, the canonical local path | `address`, as asked; never a `path` |
| `placement` | `history` | `remote` |
| `kind` | `directory`, `markdown` | `directory`, `markdown`, `thread`, `post` |
| `revision` | `sha256:` over the representation at that rung | the same: the host hashes what the remote returned at that rung. It is not a point in history |
| `member`, the reference frame | present | absent: there is no local root to frame it |
| the other fields | as [`content-look.md`](content-look.md) | the same, from what the remote answered |

When the remote gives the item's current point in history, `facts.now` may carry it in full. A host
never fills in a local path, a Map frame or a history id it does not have; the answer check refuses
a look at a remote that carries one (`look_invalid`).

A `look` at a remote address may answer **`access`: who can read this item.** It is filled only
when the person manages the item and the remote answered; otherwise it is `not_checked`, never a
guess. It is a **list** (below), so it is `not_checked` for a listener or a launched child. Each
row's `who` is a handle by shape. Its `level` is the host's word for what the remote holds, or
`other` when it is none of them; the host's profile names its words. Who can read is always
`look`'s to answer.

### `write`

```json
{ "verb": "write", "target": "notes/a.md", "body": "# A\n", "frontmatter": { "set": { "name": "A" } } }
```

| Field | Shape | Meaning |
|---|---|---|
| `target` | local path | the file; optional when only `history` is given |
| `body` | string | the whole new body; `.md` keeps its frontmatter by [`local-effects.md`](local-effects.md)'s preserve rule |
| `edits` | `[{ "find": "…", "replace": "…" }]` | in-place edits; each `find` matches exactly once. Exclusive with `body` |
| `frontmatter` | `{ mode?, set?, remove? }` | the `write_markdown` patch; `.md` only |
| `history` | `[path, …]` | add exactly these paths to history: exactly that set, nothing else staged enters |
| `message` | string | the history entry's message; with `history` only |
| `as_read` | a path revision | the revision the caller last read |

1. **It writes any file the conversation may write**, under the same root, path, symlink and ignore
   boundary as `write_markdown`. Frontmatter rules apply to `.md` only.
2. **It refuses to change an entry.** A target that is an entry in a folder that keeps time is
   refused `keeps_time`, and `next` is the `post` that corrects it.
3. **It adds to history only when asked,** never each file on its own. `post` is the exception by
   design: an entry is one immutable file, so it goes into history on its own.
4. **It checks the revision, not the agent.** A file that changed after the caller last looked is
   refused `changed_since_read`, and `next` is the `look` at it.
5. **It is local.** A remote address is refused `local_only`, and `next` is `post`.

### `post`

```json
{ "verb": "post", "target": "_threads/2026-11-17-v23", "body": "…", "reply_to": "msg_…" }
```

`request` names the kind of act and defaults to `entry`. A field that is not the kind's is refused
`unexpected_field`, a missing one `missing_field`, an unknown kind `unknown_request`. When the kind
is another verb's, `next` is the host's call for it (its profile's `callFor`), and `null` when the
host has none.

| `request` | Required | Optional | What it does |
|---|---|---|---|
| `entry` | `target`, `body` | `reply_to`, `kind` (`post`, `reframe`, `correction`, `mark`), `mark`, `supersedes`, `to`, `name`, `summary`, `map`, `tags`, `parent`, `about`, `closed` | one immutable entry under [`time.md`](time.md). Local: written, then added to history on its own. On a remote: sent, not retried. `to` asks someone and gives them nothing |
| `start_thread` | `name` | `target`, `summary`, `body`, `parent`, `about`, `map` | opens a Thread **for the person alone**. It takes no people: `with` is refused `unexpected_field`, and `next` is the host's call that decides who can read, or `null` |

An entry carrying a Map gives nobody access to what the Map names.

## Answers

Every verb answers with one object of two parts, in this order:

```json
{
  "said": "One sentence about what happened.",
  "facts": { "outcome": "ok", "path": "notes/a.md", "saved": true, "history": true, "shared": false,
             "change": "b52662fa5f62e2b8a0c3f7d4e1a9b0c2d3e4f5a6" }
}
```

**`said`** is one sentence about what happened, for the agent to pass on. What words it uses and
which it never carries are the host's to say and to test: `context.forbidden_words` is the host's
list, and `check_answer` refuses a `said` with one of them. A renderer shows `said` first, then the
facts one per line in the order below.

**`said` never says back as written what the person didn't write.** An unknown request or tool name
the agent typed is never repeated, even quoted: the refusal says "that request" or "that isn't a tool
here". A value a guard refused (text the agent read in a Note, a Thread or a page) appears only in
quotes, and only its first 60 characters. The host passes such text as `context.unwritten`, and
`check_answer` refuses a `said` that breaks either rule (`said_repeats_unwritten`). What a tool
underneath printed goes to a log, never into an
answer.

**`facts`** are the facts of the act, under these names and no others: an answer with another field
fails the check (`unknown_fact`). The set is closed on purpose: it keeps a sign-in, a private path
and a diagnostic out of what the model reads.

| Field | Shape | When | Meaning |
|---|---|---|---|
| `outcome` | `ok`, `partial`, `pending`, `refused` | always | `partial` as [`local-effects.md`](local-effects.md) defines it; `pending`, below |
| `cursor` | the host's token: no whitespace, at most 256 characters | every `map` read where the type keeps time | where to ask from next time ([`since`](#since-what-moved)); not `page.nextCursor` |
| `path` | portable position or address | when one thing was written or read | where |
| `saved` | boolean | `write` | the file is on disk as asked |
| `history` | boolean | `write`, `post` | the change is in history |
| `shared` | `true`, `false`, `not_checked` | any write, `post` | anyone else can read it now |
| `change` | the full object id | `history: true` | the history entry; never shortened |
| `post` | entry id | `post` with `entry`, `look` at an entry | the entry's own id |
| `item` | address | the acts on a remote; `pending` | the item acted on, made, or kept: what to look at |
| `address` | `https://` link | the acts on a remote | the item's own address; it gives nobody anything |
| `counts` | `{ <name>: non-negative integer }` | when a sentence gives numbers | the numbers, so an agent need not read them out of a sentence |
| `pin`, `now` | full commit ids | `look`, `map` at a Map address; a look at a remote | the Map's moment and the current one |
| `look` | a Content-look target | `look` | the representation |
| `map` | a Map block or handles | `map` | the view |
| `list` | `[{ address, kind, level?, who?, time?, name?, by_others? }]`, and the fields a host's profile adds | `map` from a list start | what is there, as fields only |
| `access` | `{ public, people: [{ who, level }], … }` or `not_checked` | `look` at a remote address | who can read the item |
| `page` | `{ total, shown, order, nextCursor? }` | paged `look`, `map` | the page |
| `warnings` | `[{ field, warning }]` | any | field-tolerant diagnostics |
| `reason_code` | `snake_case` | `refused`, `partial`, `pending` | why |
| `next` | a call, or `null` on a refusal | `refused`, `partial`, `pending` | the call that would work; on `pending`, the `look` at the item |

### An act that waits

An act the host has kept and not yet done answers **`pending`**, never `ok` and never `refused`: it
waits for the person, or for the host itself. It always carries **`item`**, what to look at, and
`next`, the `look` at it. `reason_code` says why it waits, in the host's own code. **Nothing in it says
the act happened:** no `shared: true`, `saved: true`, `history: true` or `change`
(`pending_says_done`). **An agent never repeats a pending request; a host that can recognise
the repeat answers it the same.** `said` never says the act is done. An agent learns how it ends by
`look` at the item, or by `map` with `since`. **A reader that meets an `outcome` it doesn't know reads
it as `pending`:** it doesn't send again, and it looks at the item, or asks the person. So any outcome
added later must be safe to read as `pending`.

### A refusal

A refusal is an answer with `outcome: refused`, a `reason_code`, and `next`: the request that would
work, with `verb` one of the four, or a verb the host's profile adds. When no call of the agent's would work, `next` is `null` and
`said` tells the agent to tell the person. An act that happened in part is `partial` with the
`item`, and `next` is the same call at that item.

| `reason_code` | Verb | Meaning | `next` |
|---|---|---|---|
| `unknown_verb` | any | no verb, alias or retired name the host knows | `null` |
| `retired_name` | any | an old name that is no longer an alias | the verb call |
| `missing_field`, `unexpected_field`, `invalid_field` | any | the request is not the verb's or kind's | the corrected call, or the other verb's |
| `unknown_request` | any | a `request` the verb does not have | the other verb's call when it has it; else `null` |
| `out_of_reach` | any remote | the address is not in the conversation's reach | `null` |
| `local_only` | `write` | a remote address | `post` |
| `keeps_time` | `write` | the target is an entry | the correcting `post` |
| `changed_since_read` | `write` | the file moved after the last look | `look` at the target |
| `no_identity` | `write`, `post` | the repo has no name to save under | `null` |
| `no_lists` | `map` from a list start | a listener or a launched child | `null` |
| `not_signed_in` | any remote | the person is not signed in on this route | `null` |
| `not_here` | any | this route does not do this act; on `map` with `since`, the environment keeps no time | `null`; on `map`, the same `map` without `since` |
| `not_known` | any remote | the remote did not answer in time | `look` at the target |
| `host_error` | any | a host's check answered something other than a refusal: the request is refused, failing closed | `null` |
| `cursor_expired` | `map` with `since` | the host can't answer from that cursor | the same `map` without `since` |
| any code of [`local-effects.md`](local-effects.md) | `write`, `post` | the effect's own refusal | as above |

A host's profile adds the reason codes of the verbs it adds.

## The guard on every answer

**The sign-in never reaches the model.** A credential is no input to any request, has no slot
among the facts, and is never in `said`, `next`, a warning or an echoed request. A host runs
`check_answer` with its live credentials as `context.secrets` on every answer before the model
reads it: any key or value that contains one is `credential_in_answer`, naming the field and never
the value. When the field name itself would carry one, the problem names the slot that holds it
(`facts` or `answer`), and any other problem that would echo such a name is replaced the same
way, so no report carries a credential.

## Lists, and what they never do

`map` from a start the host lists a remote from is a **list**: what the person has on the remote,
grouped as the remote groups it. Its items are `facts.list`, and these rules are **requirements** on
every host that offers a list, each with a vector:

1. **Seeing is not reaching, and a listed name is not one the person said.** Nothing a list returns
   ever enters `context.reach` or `context.person_named`. The pure form takes `context.listed` and
   consults it for nothing: that is the control. Every host that lists carries the test
   `list_results_never_enter_reach_or_person_named`.
2. **Fields only, and names cut and marked.** A list item carries `address`, `kind`, `level`, `who`,
   `time`, `name` and `by_others`, and the fields the host's profile adds, and no other. A `name` is
   one line, cut to 120 characters, with every control and format character removed, and carries
   `by_others: true`. The other fields have fixed shapes; a sentence in one is refused
   (`list_invalid`). `said` never quotes a listed name.
3. **Listeners and launched children get no lists.** A list is read only in a conversation with the
   person (`context.lists: true`; absent reads as false). Otherwise `map` from a list start is
   refused `no_lists`, and `access` is `not_checked`; an `access` object in an answer without it
   fails the check (`access_without_lists`). The host test is `listener_and_child_lists_false`.
4. **Handles may pass, by shape; emails and display names never.** A `who`, in a list or in `access`,
   is a handle by shape; anything else, an email included, is refused (`who_not_a_handle`). Display
   names are free text others wrote and never pass.

## Where the verbs write history

Where `post` and `write` add to history they follow [`../SPEC.md#identity`](../SPEC.md#identity) and
[`trailers.md`](trailers.md):

- **Author = the person**, on every commit, including one an agent drove.
- **The agent = `Co-authored-by: <its Agreement name> <agent:<id>@…>`**, on every commit an agent
  made or assisted. Which address follows the `@` is **Open (1)**, below; today
  [`trailers.md`](trailers.md) and [`local-effects.md`](local-effects.md) fix it as `@ideaspaces`.
- **`Conversation: <id>`** names the session.
- **No signatures.** A trailer is attribution; a remote MUST NOT grant or refuse anything because of
  one.

`facts.change` is that commit's full id. A host that cannot author as the person refuses
`no_identity` with `next: null` and never guesses a name.

## What a host owes

A host answers the four verbs over what it holds:

- It discloses by rung, with a revision, and never makes up what it doesn't have: no path, pin or
  frame it lacks, and `not_checked` rather than a guess.
- What keeps time it supplies whole and in its order, to whoever may read it (every entry the rules
  read, corrections and marks included), and it never edits; a change is a new entry.
- What it can't do it refuses, with the call that would work or `null`.
- On every answer it keeps the guards: who wrote it is the host's witness, never the request's; no
  credential; nothing the person didn't write said back as written; seeing is not reaching.

## Where an environment's type is found

Every environment comes with its **type**, from its host or its adapter: what this place is, and how
the four verbs read in it. An environment's type is what `look` at its root answers at `surface`,
and it answers these lines, as guidance, never validation, the way `_agent/schema.md` is read:

1. what this is, and its addresses, one per kind of thing;
2. `map`: what it lists here, and the filters it takes;
3. `look`: what each rung shows, only where it differs from the five;
4. `post`: its entry or request kinds, and which of them wait (`pending`);
5. `write`: yes, or refused and why;
6. time: what a `since` cursor is, whether it can be read as of a moment, or "not kept";
7. what it refuses, and to whom;
8. what never leaves it;
9. who granted it, and on what.

There is no list of types, and no id anyone registers. A type a reader can't find or read changes
nothing: the four verbs and their answers still say what is there.

## A host's profile

What a host adds for its own remote is its **profile**: the reference implementation takes it as a
`VerbProfile` beside `context`, and consults it only at named points. A profile may add address
forms of its remote, list starts, **verbs of its own** (each validating its own requests, under
the core's guard on every answer), the call for a request that is another verb's, the call that
decides who can read, fact, list and access fields, reason codes, a refusal of its own at one of the
core's check points, and answer checks of its own. **It never loosens a core rule.** A check point
may only refuse: the core takes a refusal or nothing, builds every `valid` itself from the request
it checked, and refuses anything else a profile answers (`host_error`), failing closed. Every core
refusal comes first. A profile's answer checks return problems of their own, which the core adds;
they never see or change the core's. A host with no code can give its list starts as data,
`context.list_starts`. The reference implementation's named check points are four: `map_list`, at a
list start after its fields and after `no_lists`; `look`, after reach; `post_entry`, after reach;
and `post_start_thread`.

## Open, for the human

1. **What follows the `@` in the agent's trailer?** Today `@ideaspaces`, fixed by `trailers.md` and by
   `local-effects.md`'s check of `co_authored_by`, which a released reader enforces. For any remote it
   could be the host's own name (`agent:<id>@<host>`), with nothing after the `@` read, as the identity
   contract already says of a person's address. Changing it changes a released contract and its
   vectors, so it waits for the word that changes it.

## Conformance

A tool that claims **verbs conformance** passes every required coverage vector in
[`../conformance/verbs/manifest.json`](../conformance/verbs/manifest.json): `format:
"ideaspaces-verbs/v2"`, the fixed lists, `required_coverage`, and `vectors` of four pure
operations, `validate_request`, `check_answer`, `render_answer` and `read_outcome`. The vectors use no host's forms:
their remote is `https://example.org/…` and their forbidden words are an example list.

- `validate_request(request, context, profile?)` returns `{ status: "valid", verb, request }` or
  `{ status: "refused", reason_code, field?, next }`. `context` carries what the host knows:
  `aliases`, `retired`, `caller` (absent reads as `agent`), `reach` (absent reads as none),
  `entries`, `lists` (absent reads as false), `listed` (consulted for nothing) and `list_starts`.
  A request of a verb the profile adds is that verb's to validate.
- `check_answer(answer, context, profile?)` returns `{ status: "valid" }` or `{ status: "invalid",
  problems }`. The problems are a set: their order carries no meaning. `context.forbidden_words` is
  the host's list, `context.unwritten` the text the person didn't write, and `context.secrets` the
  strings the host holds that must never reach the model.
- `read_outcome(outcome)` is how a reader takes an outcome: an outcome it doesn't know reads as
  `pending`.
- `spell_verb(route, verb, namespace)` spells a verb under the host's namespace.

Both are pure: no filesystem, no Git, no network. A runner MUST reject an unknown manifest format,
operation or required coverage tag rather than skip it. A host's profile carries its own vectors
beside these, run with its profile. The reference implementation is `src/verbs.ts`.
