---
name: "The IdeaSpaces profile of the verbs: what our CLI adds to the protocol's six"
summary: "Handed off from the protocol's verbs page on 2026-11-29, on the human's 4.29 ('Protocol shouldn't have things whih are very specific to our service. Thos should go into our CLI'). Everything here was normative on schema/verbs.md at 28918b4 and is our CLI's now: the ideaspaces namespace and old names, our address forms and typed who, the account's lists and groups, place, link, knock and the typed-email terms, the access levels (as they are, waiting for the access page), a look at IdeaSpaces and its Agreement rule, the press list and the daily limit, the Git hardening for sync, the words a person reads, and the questions for Backend. Its vectors are beside it. Not part of the protocol; never in a protocol release."
status: handed-off
---

# The IdeaSpaces profile of the verbs

**What this is.** The protocol's page [`schema/verbs.md`](../../schema/verbs.md) holds the six verbs
for any remote. This document is what **our CLI adds for the IdeaSpaces remote**, taken out of that
page on 2026-11-29 (the human: "Protocol shouldn't have things whih are very specific to our
service. Thos should go into our CLI"; "Technically people should be able to push repos to github
if they want"). Every rule here was normative on the page at `28918b4` and keeps its meaning; only
its home changed. Its code is [`profile.ts`](profile.ts), a `VerbProfile` the protocol's
core consults only at its named points; its vectors are [`verbs.vectors.json`](verbs.vectors.json),
in the protocol's manifest format; and [`verbs.test.ts`](verbs.test.ts) runs them through the profile,
with this document's word test.

**Where it lives.** On the protocol's local branch `spec/five-verbs`, in `handoff/ideaspaces-cli/`,
outside the package (`package.json` `files` does not list it) and never in a release. Moving it into
the CLI's repository is a card of its own; until then the CLI's builder reads it by ref. Where this
document says "the core page", it means `schema/verbs.md`; where it says "IdeaSpaces" or "the
service", it means our remote.

**What holds it.** Since 2026-11-29 the protocol's reference implementation `src/verbs.ts` knows
none of this: every rule here is `profile.ts`'s, and runs only when a host passes it. The CLI takes
`profile.ts` and its vectors with this document when it moves.

## The namespace

Our routes spell the six verbs as the CLI's own commands, under one name, `ideaspaces` (the core page's "one namespace of its own"):

| Route | Spelling | Example |
|---|---|---|
| CLI | `ideaspaces <verb>` | `ideaspaces look notes/a.md` |
| An MCP server | server `ideaspaces`, tool `<verb>` | `mcp__ideaspaces__look` as Claude Code names it |
| A flat tool list (Pi, the Claude Code plugin's own tools) | `ideaspaces_<verb>` | `ideaspaces_look` |

A route MUST NOT prefix inside the namespace (`mcp__ideaspaces__ideaspaces_look` is wrong), and MUST
NOT offer a second tool named `write` beside the verb: a route that serves file tools serves them
through this `write` or under another server name. The constant for each verb lives in one place per
host, and every guard keyed on a tool's name is keyed on that constant, so an alias meets the same
guard as the verb. Because the acts that change who can read are one tool, a host can allow it, ask
on it or leave it out by its name.

### Old names

Old names are **aliases** of the verb they fold under, in the CLI and in the Claude Code plugin,
until 1.0. An alias takes the same request and gives the same answer as its verb; a **retired** name
answers one refusal, `reason_code: retired_name`, whose `next` is the verb call. The host's catalog
says which name is which (the CLI's `aliases` and `status: retired` already do). A host that cannot
list an alias without offering a second choice for one act lists the verbs alone; which hosts list
aliases is the host's release note, not this page. An old name that did in one call what is now two
(`threads new` with recipients, `threads send`) is not an alias: it is kept as it is or retired.

| Verb | Folds under it |
|---|---|
| `map` | `map_read`, `map_create`, `map_add`, `map_remove`, `space_list`, `space_add`, `space_remove`, `hosted_thread_add`, `hosted_threads_list`, `hosted_spaces_list`, `navigate` for a folder; the CLI's `map`, `spaces`, `vaults`, `repos`, `orgs members` |
| `look` | `look`, `navigate` for a position, `skill`, `read`, `path_revision`, `hosted_thread_read`, `agent_status`, `agent_result`, `listener_status`; the CLI's `look`, `threads open`, `threads members`, `status`, `share list` |
| `write` | the file `write` and `edit`, `note_write`, `commit`; the CLI's `write` and `commit` |
| `post` | `threads_post`, `hosted_thread_post`, `hosted_thread_draft`, `thread_attach` on this machine (a `reframe`), `thread_gather` (opens a Thread), `is_threads` of the plugin; the CLI's `threads post`, `threads new` with nobody, `threads close`, `threads attach` |
| `share` | `hosted_share`, `hosted_thread_invite`, `is_share` of the plugin; the CLI's `share person`, `share team`, `share visibility`, `share history`, `share remove` (the person's take back), `threads add`, `threads remove` (the person's take back) |
| `sync` | `post` with `sync` and `sync_check`, as this page had them before; the CLI's `publish`, `push`, `pull`, `sync` and `integrate` (the human, 2026-11-28: "Yes"), each as the request of the same name, `publish` and `integrate` as `sync` |
## Our address forms, and who

**What a Space is.** Moved here from SPEC's opening on 2026-11-30 (the Protocol guardian: it "is our
service's (4.33), and it makes the first page read as ours"), word for word:

A **Space** is the shared place a person or a company works in: their own Space, or a Company Space. It was called a Vault until 2026-11-14. A Space holds Repos, Threads, and the people and agents who work there; membership comes from grants on the Space, and being in a Space never grants its content. A **Map** is a view: pointers into Repos, Notes, Threads and agents, each with a depth and, for a moment, a pin. It holds no content and grants no access to what it points at; each content owner grants access separately, and a reader without access can ask for it through a knock. A Map is not a Space, and a Space is no longer a lens. Local and remote Spaces are separate and update independently. Import and export make copies; they do not sync Spaces.

**A Space's Map.** `map` with `add` or `remove` also changes a Space's Map, the Map of a vault
here or of a company's or a person's environment on IdeaSpaces (4.33); it takes a file as it takes a
folder. The protocol's `map` changes only a curated Map.

Our remote's addresses, beside the core page's `https://` and `repo:n_…`: a **service address** is `repo:n_…`, `thread:x_…`, `person:…`, a bare `x_…` id, an `https://` link,
  or the literal `ideaspaces`, the person's own account. Which addresses a conversation may name is
  the host's **reach** (its Thread, its launch Map's members, ids the person gave, and what its own
  act made for the person: below); an address outside it is refused `out_of_reach`.

**How who is written.** Someone is named in a typed form, never a stored one: a person by
`@handle`, always with the `@`; one of the person's own agents by its name, picked from the list a
tool gives, as `agent:<name>`; an organisation the person belongs to by the word `team`, or by
`hostname:<host>` when the person said its name. A person may also be named by an address they
typed, for now (the human, 2026-11-28), under the three terms in [`share`](#what-share-adds-on-ideaspaces). A stored id
(`person:user_…`, `agent:n_…`) is never typed: a `with` or `from` that has the shape of one is
refused `invalid_field`. A request never says who is writing: the host writes that, from what it
witnessed.

`post` with `start_thread` takes `target: "ideaspaces"` for a Thread on IdeaSpaces of the
person's own; it takes no `parent` there and no other Space as `target`, and both are refused with
`next` `share` with `place`. An entry's `parent` moves a Thread on this machine only; on a hosted
target it is refused, and `next` is `share` with `place`: on IdeaSpaces a Thread's place decides who
reads it.

## The account's lists

`map` from a list start is a **list**: `map ideaspaces` answers **Personal** (the person's own
Spaces), **each org** the person belongs to (`hostname:<host>`, with its Spaces), and **Shared with
you** (what others have shared with the person); `map hostname:<host>` or `map team` answers that
org's Spaces, and with `kind: people` its people; `map person:<handle>` answers what that person
shared with the person and the Threads they are both in. An org's Spaces are what its members can
read by being members. A list is read under the person's own sign-in and is not counted against any
limit. The core page's four list rules hold for these lists (Security, 2026-11-17, msg_c965c00b;
placed by the human, 18:31). What we add to them follows.

The four list starts are `ideaspaces`, the person's account; `team`, the one organisation the
person belongs to; `hostname:<host>`, an organisation by name; `person:<handle>`, a person. `kind`
takes `repos`, `threads`, `spaces` for the account, and `people` for an organisation only.

A list start is checked by shape before anything else: `person:` is followed by a handle and
`hostname:` by a host name, else `invalid_field` on `start`, so a list never asks the service
whether an email has an account or follows a path. `kind: people` is taken from `team` or
`hostname:<host>` only.

**An address, in one case.** An address is shown to nobody, with one
exception the human agreed on 2026-11-28: to an organisation's owner, for addresses at the
organisation's own host name. A row may then carry `email`, and only when the host set
`context.list_host` to that host name and the address is at it; any other `email` fails the check
(`list_email_not_allowed`). A list of people is built on the organisation's own members, never on
a route that suggests handles to anyone.

**Which part of the account a row is in.** Every row of `map ideaspaces` carries `group`:
`personal` for the person's own, `hostname:<host>` for one organisation's, and `shared` for what
others shared with the person, as the service's own answer groups them today (its Personal, its
organisations by host name, and its Shared with you). A row is never grouped by its order, its
name or its `level`. A host test, `account_list_rows_carry_their_group`, is the proof.

**Pending shares stay out.** "Shared with you" carries accepted shares only, until Backend confirms
that a stranger cannot put an item into a person's list without their accepting it; a host test,
`shared_with_me_lists_accepted_only`, is the proof, and this profile does not loosen it.

## `share` and `sync`: our verbs

The protocol keeps four verbs (the human, 2026-11-29: "yes, we should move sync and share out"). These
two are ours, whole: their requests, refusals, guards, sentences and cases. Three things were decided
the same day and are written in below: what sync sends is a **repo**, not a Space (`not_a_repo`); a
reader is never given the past, so a share takes no `history`; and the levels are `read`, `copy` and
`collaborate` (4.32), with collaborate carrying the past and Git, and no Commenter.

### `share`, moved whole from the protocol

```json
{ "verb": "share", "target": "https://example.org/someone/garden", "with": "@janis" }
```

`request` defaults to `share`. **Every request of `share` works on what is on the remote and on
nothing else.** A local `target` is taken only when the host knows that it names an item on the
remote too (`context.on_remote`); then that item, as it stands there, is what is shared. Otherwise
the request is refused `not_on_remote`, and `next` is `sync` with that `target`. **`share` never
compares the remote with this machine, and nothing in its answer or its facts says what is here:**
an answer that names who or a level carries no `in_sync`, no `changes`, and no count of what is
here or what moved (`local_state_in_share`). "Share this", said of something only on this machine,
is two calls, `sync` and then `share`; the share's answer then says both: `facts.synced` is `true`,
and `said` names the sync.

| `request` | Required | Optional | What it does |
|---|---|---|---|
| `share` | `target`, `with` | `grade` | lets `with` read `target`, at a level. `grade` is the host's word for a level; left out, it is the lowest |
| `visibility` | `target`, `public` (boolean) | — | makes `target` public or private, where the remote has visibility |
| `revoke` | `target`, `from` | — | **take back**: ends what `from` was given on `target`. By the person only (guard 3) |

A host's profile may add requests of its own; each is under the guards below like these.

### `sync`, moved whole from the protocol

What is on this machine reaches a remote by **syncing**, and by nothing else. A sync is an act:
nothing does it on its own, not on a save, not on a timer, not inside a share. It is not checked
against what the person said and waits for no press: it reaches nobody, and the first time it puts
a Space on the remote **private, where the remote has visibility**.

```json
{ "verb": "sync", "target": "/Users/someone/Spaces/garden" }
{ "verb": "sync", "request": "push", "target": "/Users/someone/Spaces/garden" }
```

| `request` | Required | What it does |
|---|---|---|
| `sync` (default) | `target`, a repo on this machine | `pull`, then `push` |
| `status` | `target`, a repo, or a folder or a Note in one | says whether the two are the same, and what differs by file and by who. Sends and brings nothing |
| `pull` | `target`, a repo on this machine | brings in what is new on the remote, and sends nothing of the person's own |
| `push` | `target`, a repo on this machine | sends the person's own, and brings nothing in. Refused `newer_there` when the remote has changes this machine doesn't; `next` is `sync` or `pull` |

A host may resolve other names its agents reach for, in its own profile; the core resolves none.

**None of the four overwrites anything.** Changes brought in are joined with the person's own as Git
joins them: when the changes in a file don't overlap they are joined; when they do, the file holds
both versions, marked, for the person to choose, and `facts.changes` names it with `where: "both"`
and `marked: true`. A `push` never replaces what is on the remote, and a `sync` whose `pull` left a
file marked sends nothing (`partial`, `changed_in_both`, and `next` is the same `sync`, once the
person has chosen). A host proves it by the test `sync_never_overwrites`: after each of the four
requests, no file's content on either side is lost.

`sync` takes no `with`, `from`, `grade`, `public`, `under` or `history`: each is refused
`unexpected_field`, and `next` is `share`. A remote address as `target` is refused `invalid_field`,
and `next` is `look`.

| | What the page says |
|---|---|
| **What goes** | The repo's newest entries in history, **with its past**: the first time, its whole history; after that, every entry the remote does not have. Never the folder as it lies on disk. Files saved and not yet in history do not go, and the answer counts them (`facts.counts.not_in_history`) |
| **Before anything leaves** | The host checks everything that would go, its past included, for sign-ins and keys. Clean; found (`secrets_found`, naming the file and never the value); or could not check (`check_failed`). Failing to check never means clean |
| **Only a whole repo** | `sync`, `pull` and `push` take the root of a repo of its own; anything else is refused `not_a_repo` |

**`status`.** It answers `facts.in_sync` and `facts.changes`:

| `in_sync` | What it means | `push` |
|---|---|---|
| `same` | the two have the same | sends nothing |
| `newer_here` | this machine has changes the remote doesn't | sends them |
| `newer_there` | the remote has changes this machine doesn't | refused |
| `newer_both` | each has changes the other doesn't | refused |
| `only_here` | it is only on this machine | puts it on the remote |

`facts.changes` is one row per file that differs: `{ path, where, who?, marked? }`, `where` one of
`here`, `there` or `both`, `who` the handle of whoever made the change on the remote as the remote
confirmed it, `marked: true` with `where: "both"` only. A `path` is one line of at most 240
characters with no control or format character; it may be a name others chose, so `said` never
quotes it. **`changed_in_both` means one thing:** a `sync` stopped after its `pull` because a file
holds both versions, marked.

### `share`'s three guards, moved whole from the protocol

Every request of `share` reaches other people under the person's own authority. `sync` reaches
nobody: guard 2 holds for it, and guards 1 and 3 do not. A Thread opened by `post` is the person's
alone. These are **requirements** on every host, each with a negative vector:

1. **Who, what and the act come from the person's own words.** `with`, a `grade` above the lowest, and the `target` of these acts MUST be names the person wrote in this conversation
   (`context.person_named`), never text the agent read; the act itself MUST be one the person asked
   for (`context.person_asked`: `share`, and `public` or `private` for `visibility`). A request
   whose act is not asked for is refused `not_from_person`, `field: "request"`, before who and what
   are looked at. With nothing known, it is refused. The one thing that stands as named without
   being typed is the item this conversation's own act made, as the host recorded it.
2. **The sign-in never reaches the model.** A credential is no input to any request, has no slot
   among the facts, and is never in `said`, `next`, a warning or an echoed request. A host runs
   `check_answer` with its live credentials as `context.secrets` on every answer before the model
   reads it: any key or value that contains one is `credential_in_answer`, naming the field and never
   the value. When the field name itself would carry one, the problem names the slot that holds it
   (`facts` or `answer`), and any other problem that would echo such a name is replaced the same
   way, so no report carries a credential. The one process that holds the credential for a `sync` sends to the remote's own
   address and nowhere else; how a host bounds it is its own profile's, proved by its own tests.
3. **Only the person takes back.** `revoke` from an agent is refused `person_only` before any field
   is looked at. The person's own take back (`caller: person`, which no request can set) always
   works. **Taking back ends the access. It does not undo what was read, a copy that was taken, or the past a collaborator took.**

**The person's press.** A host may hold an act for the person's own press: an agent's call for it is
checked under guard 1 first and then refused `person_press`, `next: null`, and the press arrives as
`caller: person`. Which acts a host holds, and where the press is made, are its profile's.


## A look at IdeaSpaces

**A look at something on IdeaSpaces** names it by its address, never by a path on this machine:
a Space by `repo:n_…`; a folder or a Note in it by `@<root>//<position>`, whose root is the Space's
id on the service; a Thread by `thread:x_…`; a post by the Thread and `post: msg_…`. Its
`facts.look` is the local representation with three differences, and nothing in it is made up:

| Field | A local look | A look at IdeaSpaces |
|---|---|---|
| where | `path`, the canonical local path | `address`, as asked; never a `path` |
| `placement` | `history` | `remote` |
| `kind` | `directory`, `markdown` | `directory`, `markdown`, `thread`, `post` |
| `revision` | `sha256:` over the representation at that rung | the same: the host hashes what the service returned at that rung. It is not a point in history |
| `member`, the reference frame | present | absent: there is no local root to frame it |
| `position`, `depth`, `name`, `summary`, `surface`, `children`, `page`, `post` | as [`content-look.md`](../../schema/content-look.md) | the same fields, from what the service answered |

| Rung | A Space or a folder | A Note | A Thread | A post |
|---|---|---|---|---|
| `name` | its name | its name | its name | its name, and `post` |
| `summary` | and its summary | and its summary | and its summary | and its summary |
| `surface` | its README's body, or `null` | its body | `null`: a Thread on the service has no README | its body |
| `children` | its direct entries, paged | — | its posts' handles, paged by the service's cursor as `page.nextCursor` | — |
| `full` | surface and children | its body | its posts' handles | its body |

When the service gives the item's current point in history (it does for a Space's tree and a
Note's read today), `facts.now` may carry it in full; a Thread has none, and `now` is then absent.
A host never fills in a local path, a Map frame or a history id it does not have; the answer check
refuses a look at IdeaSpaces that carries one (`look_invalid`).

**An Agreement on IdeaSpaces is an item of its own,** not a frame: a look at IdeaSpaces takes no
`agreement`. For a Space it is refused `unexpected_field`, and `next` is the look at
`@<root>//_agent/agreement.md`, read as any Note. For a Thread on IdeaSpaces it is refused with
`next: null`: where the service keeps a hosted Thread's Agreement is not known yet (below).

A `look` at a service address answers one more fact, **`access`: who can read this item**. It is
filled only when the person **manages** the item and the service answered; for anything else it is
the literal `not_checked`, never a guess; and it is a **list** (below), so it is filled only in a
conversation with the person (`context.lists: true`) and is `not_checked` for a listener or a
launched child, whatever they may `look` at. Its shape is closed: `{ public, people: [{ who, level,
history? }], teams: [{ hostname, level, history? }], pending }`, where `who` is a handle by shape and
`pending` a **count** of knocks not yet answered. **`level` is one of our words, or
`other`,** as the host maps what the service holds, and never a guess:

| What the service holds for the row | `level` | `history` |
|---|---|---|
| read | `read` | — |
| read and a copy | `copy` | — |
| read, change, and with them the past ([`access.md`](../../schema/access.md)) | `collaborate` | — |
| a Thread's read and post | `read_and_post` | — |
| anything else: a bundle that is none of these, such as change without the past | `other` | — |

`history: true` goes with `read` only. A row is never called `collaborate` unless it can change the
item, nor `copy` unless it can take a copy. What `other` is, and whether it needs a word of its
own, is **Open, for Backend and Security (6)**. An `access` the host could not read whole is
`not_checked`, never a shorter list. No email, no display name, no address that lets anyone in ever appears (the rules under
Lists). Who can read is always `look`'s to answer: `share` with nobody named is refused, and the
refusal names `look`.

The access levels above, and the share levels below, are **the human's decision of 2026-11-29**
(4.32): read, to see it as it is now, with no copy, no past and no Git ("we open door"); copy, a
snapshot of a repo with no past ("Like a github template"); collaborate, to change it, with its past
and Git ("git history is part of collaboration"). No Commenter: "There actually are no comments.
There are threads about something." A reader is never given the past. w-pm's Note, rewritten, is
the one page every layer cites.

## What `share` adds on IdeaSpaces

Beside the core page's `share`, `visibility` and `revoke`:

| `request` | Required | Optional | What it does |
|---|---|---|---|
| `place` | `target` (a Thread), `under` | — | puts a Thread under a post of another Thread, or in an organisation's Space. The people who read the parent can then read and post in it; an organisation's members can find it. Moving it away again takes it from them, so that is the person's own (guard 3) |
| `link` | `target` | — | opens `target` to knocks and answers its address: whoever opens the address signed in can knock, and the person lets them in. It gives nobody access by itself |
| `knock` | `target` (an address the person gave), `body` | — | asks, for the person, to be let into something they cannot read: one sentence saying why. Its owner answers by their own press; no call of an agent's lets anyone in |

The act words for guard 1 are, beside the core's: `place`, `link`, `knock`. `under` comes from the
person's words as `with` does.

**The levels.** One set of words on every route. A host maps them to its service's words; the
rule for what each hands over is [`access.md`](../../schema/access.md)'s.

| `grade` | What the other gets | Can it be taken back |
|---|---|---|
| `read` | to read it as it is now: no copy, no past, no Git | the access, yes. What was read stays read |
| `copy` | to read it and take a snapshot of the repo that is the taker's own. Never its history | the access, yes. A copy taken stays |
| `collaborate` | to read, copy and change it, its whole history, and Git on a whole repo, with the stream of updates | the access, yes. **History once taken can't be taken back** |
| `read_and_post`, on a Thread only | to read the Thread and post in it | yes |

- `read` needs no word from the person. Every other level is a word the person said (guard 1).
  `read_and_post` is the default for a person added to a Thread and needs no word for one; for an
  agent the default is `read`.
- A folder or a Note inside a Space is shared to `read` only.
- **What can't be undone takes the person's press** ([the press](#the-persons-press-and-the-days-limit)): `grade:
  collaborate` and `public: true`.

**Who.** `with` and `from` take the typed forms above.

- **A team is a set that changes.** An answer about one says how many people it is now
  (`facts.counts.people`).
- **An address, for now.** A typed address is taken as who under three terms (Security,
  2026-11-28): one rule for a Space, a Note and a Thread; each address is counted by the service as
  a new person; and the answer never carries the handle of the account it found, nor says whether
  one exists. So an answer to a share by address has no `with`, and one sentence for both cases.
- **Someone new, on a Thread.** A colleague, or someone the person has exchanged with, is added
  directly. Anyone else is not added by `share` (the human, 2026-11-28: "User copies a url and
  anyone can knock if it is not public thread"): the request is refused `new_to_person`, `next` is
  `null`, the answer carries the Thread's `address`, and `said` tells the agent to give it to the
  person to send. The newcomer knocks; the person lets them in. A named address that is not a
  colleague's answers the same refusal whether or not anyone holds it.

**What a host must know about a door** (the service's, restated because `link` and `knock` meet
it): a Thread takes knocks from whoever holds its address unless its owner closed it, so for a
Thread `link` answers the address and opens nothing that was closed by the person. An item takes
none until its owner opens it, so for an item `link` is the act that opens it, and the person asked
for it by name. A link that itself lets someone in is not in this profile; when a service has one, it
is a credential under guard 2 and never in an answer.

## Syncing with IdeaSpaces

Our older request names resolve: `make_same` is `sync`, `check` and `fetch` are `status`, `bring_in`
is `pull`; and `post` and `share` point `publish` and `sync_check` to `sync`. The core resolves none. The human's words behind the core's rules:

What is on this machine reaches a service by **syncing**, and by nothing else, and it is the verb
**`sync`** (the human, 2026-11-28). It is its own thing: it happens whoever the Space is later
shared with, and the level is chosen at the share, not here (the human, 2026-11-28: "locally I
should sync my remote. I never know with whom I'm going to share just the snapshot (copy) or work
on a whole thing (collaborate). Lets keep it simple").


**It is an act, and nothing does it on its own** (the human, 2026-11-28: "sync should be explicit
action user takes. They have local version they work with and then they sync it"): not on a save,
not on a timer, not inside a share. **The host doesn't make decisions** (the human, 2026-11-28):
it does not refuse a sync for not coming from the person's words, and no sync waits for a press.
When the person speaks of something on their computer that they mean to share, the agent syncs it
and shares it, and says both. "Users will get used to how to express what they want."


Bringing in as Git does: the human, 2026-11-28, "Bring in. Basically we should resolve this as git
does it". The four names: the human, 2026-11-29, "yes, lets move forward with verbs". `share` and
local state: the human, 2026-11-28, "share shouldn't care about my local state. I share what is online
and I decide what state is there".

**The Git child for `sync`, as our hosts bound it** (the core page's guard 2 leaves it to the
host):

**The one child that holds the credential for `sync`** sends the Space to the exact `https://`
address the service gave for the item, and to nothing else. The credential is passed in the
child's environment as a header scoped to that address (`http.<address>.extraHeader` via
`GIT_CONFIG_KEY_n`/`GIT_CONFIG_VALUE_n`), never in argv, a file or the Space's config. Before the
child starts, the host refuses a Space whose own config rewrites or redirects addresses
(`url.*.insteadOf`, `url.*.pushInsteadOf`, `remote.*.pushurl`): `reason_code: redirected`,
`next: null`. The child runs with hooks off (`core.hooksPath` pointing at an empty folder),
`core.fsmonitor=false`, an empty `credential.helper`, `http.followRedirects=false`,
`GIT_TERMINAL_PROMPT=0`, and no `GIT_TRACE*` or `GIT_CURL_VERBOSE` in its environment. A pure
vector cannot check Git config, so this is proved by the host's own tests, which every host that
offers `sync` carries: `sync_refuses_space_with_insteadof` (and `pushInsteadOf`, `pushurl`),
`sync_runs_no_hooks` (a `pre-push` hook that writes its environment to a file must not run),
`sync_token_only_in_that_git_child_env`, and for the check before anything leaves,
`sync_refuses_a_found_key` and `sync_refuses_when_the_check_cannot_run`.

## The person's press, and the day's limit

Undo for what can be undone, the person's press for what can't (the human, 2026-11-28).

- **One call, from anywhere:** a share to `read` or to `copy`, adding a colleague to a Thread,
  `place`, making private, `link`, `knock`, everything `post` does, and every `sync`. The person is told what was
  done, and can take it back.
- **The person's press:** a share to `collaborate`, a share with `history: true`, and making
  public. Each hands over something that can't be taken back. An agent's call for one is checked
  under guard 1 first and then refused `person_press`, `next: null`: nothing was shared. The host
  puts the choice in front of the person, stating the level and that the whole history goes with
  it: on a card in a window; where there is no window, on the service's own page, whose address is
  `where`. The press arrives as `caller: person`, which no request can set.
- **`--yes` on a command line is not the person's press.** Whoever runs the command types it, and
  that is the agent (Security, 2026-11-27).
- A host that has the person's own typed command and can tell it from an agent's call may take it
  as the press. No route can today; when agents hold a narrower sign-in of their own, a terminal
  can.

Two further facts about these acts belong to the answer: `sync` puts the item on the service
**private**; and the sentence for a share to `collaborate` says that the history goes and can't be
taken back. Counting, limits and what the service does are the service's contract; this page fixes
only that the 201st act in a day answers `limit_reached` with `until`, and that take back is never
counted.

**On a host's narrowest setting** (a conversation other people's words reach, such as the
Desktop's Read and post), `post` is an entry of words: it starts no Thread, moves none, closes none,
carries no Map; no `sync` is offered; and `share` prepares at most a card for the person's press
(Security, 2026-11-27).

## A journey, as calls

Seven things a person says, each as the call an agent makes. The first changed most on 2026-11-28:
of something only on this computer it is two calls, a sync and then a share, and both are said.

| The person says | The call | What comes back |
|---|---|---|
| "Put this where my team can read it" | `share { target: <the folder>, with: "team" }`; when it is only on this computer, `sync { target }` first, then the same `share` | Shared with the team to read, with how many people that is, of what is on IdeaSpaces. When a sync came first, the share's answer says so (`synced: true`); it says nothing else about this computer |
| "Who is in the team?" | `map { start: "team", kind: "people" }` | One row for each member: a handle and a role |
| "Share it with @janis" | `share { target, with: "@janis" }` | Shared to read. "To work on together" is `grade: "collaborate"`, and ends in the person's press |
| "Give me a link for them" | `share { request: "link", target }` | The item's `address`, open to knocks |
| "Who can read it now?" | `look { target }` | `access` |
| "Start a Thread with Janis and me" | `post { request: "start_thread", target: "ideaspaces", name, body }`, then `share { target: <that Thread>, with: "@janis" }` | The Thread, the person's alone; then Janis added, or, when he is new to the person, the Thread's `address` to send |
| "Put this on IdeaSpaces", for yourself | `sync { target: <the folder> }` | On the service, private |

## Open, for the human

No row on this page is open for the human. Answered and written in above: sync is a verb of its
own (4.11) with four requests, `status`, `pull`, `push` and `sync` (4.18); a share goes through when
this computer is ahead (4.12) and says nothing about this computer (4.15); a sync can bring in
without sending (4.13), resolved as Git resolves it (4.17); the host doesn't make decisions, and the
agent syncs and then shares (4.14); a sync is an explicit act that sends the newest entries with
their past, and the CLI's five commands are its old names (4.10). Sync Threads stay the human's
thought and are not on this page.

## What this profile needs from others

The page decides none of these. It says what it needs, and works as written until each answers.

| # | The question | Whose | What the page does until then |
|---|---|---|---|
| 2 | Which trusted input tells a host's CLI what the caller may list (`context.lists`) and reach (`context.reach`), for a person at a terminal, a conversation, a listener and a launched child? Never a flag an agent sets, nor what a command's arguments say | The host's owner, with Security | `lists` absent reads as false and `reach` absent as none: a list or a look at IdeaSpaces is refused, never widened |
| 3 | What establishes that "Shared with you" holds accepted shares only? The service's rows carry no acceptance state | The service's owner (Backend) | Rule 6 under Lists: the host test `shared_with_me_lists_accepted_only` is the proof, and until it holds a host does not list the `shared` group |
| 4 | What gives a complete count of the knocks waiting on one item? The call that exists is bounded, and a pending invitation is not a knock | The service's owner (Backend) | `access` is `not_checked` when the count is not whole; it is never a number the host could not count |
| 6 | Which bundles does the service hold today that are none of the page's levels, and how many rows have one? Is `other` enough for them, or does each need a word? | Backend and Security, then AX for the words | Such a row is `other`, never `collaborate` or `copy` by guess |
| 7 | Where does the service keep a Thread's Agreement, and by what address is it read? | The service's owner (Backend) | `look` at a Thread on IdeaSpaces with `agreement` is refused, `next: null` |

The numbers are those of the six questions the first build of `map` and `look` against this page met, on 2026-11-28; 1 and 5 are answered on this page, and so is how 6 is written; 7 came from the same build a day later.
## Our conformance additions

`context.forbidden_words` is the list a `said` sentence must not contain,
  the manifest's `said_forbidden_words` (AX's, [below](#words-said-never-contains));
  the check also refuses a hash (seven or more hex characters in a row with both a digit and a
  letter, so neither a plain number nor a word spelled in hex letters) and a `next` that is not a
  verb call. `context.secrets` is the list of strings the host holds that must never reach the model: its
  live credentials, a link that lets someone in, a canary in tests; any answer containing one is
  `credential_in_answer`. `context.list_host` is the organisation whose owner is reading its people.


Beside these, `check_answer` refuses a `next` that carries a Git command, and a `said` that tells
the model to run one. Our extra context fields: `team` and `hostname:` list starts, `list_host`,
and the address forms above.

**The word test.** Every `said` sentence and every line of a verb's description in this document passes
`check_answer` with the forbidden list: the package's own test reads this document and fails when one
does not. A host runs the same test over the sentences, refusals and help lines it ships.


## The words

> **AX's.** The `said` sentence for each result and refusal, each verb's description, and the words
> none of them contains. A person and an agent read the same sentence and understand each other,
> while Git stays inside the tools (the human, 2026-11-17 and 2026-11-28); the person's word for
> where things live is **Space**. These are versioned strings an agent copies into what it tells the
> person: changing one changes behaviour, so a change here is a change to this page. The rows added
> on 2026-11-28 are Integrator's placeholders, written to AX's rules and its test of that day, and
> are AX's to reword.

### How a `said` sentence is written

- **One sentence, the act first, in the past tense:** "Saved…", "Posted…", "Shared…". A refusal
  opens with what did not happen: "Not saved…", "Not shared…".
- **It says what is not done yet** when the person would want to know: "not in history yet", "only
  on this computer". The person's whole picture is four places: on this computer, in history, on
  IdeaSpaces, shared.
- **A refusal says the next act in the same words as `next`**, so an agent that reads only `said`
  still makes the right call. When `next` is `null`, it says **tell the person** or **ask the
  person**, and never what to run.
- **`{name}`** is the item's own name as the person sees it (a Note's name, a Space's name),
  never a path the person did not choose. **`{thread}`** and **`{parent}`** are a Thread's name,
  **`{who}`** a handle as the service confirmed it, **`{level}`** the level in the page's own word
  ("read", "copy", "collaborate"), **`{until}`** and **`{as_of}`** a time in the person's own zone
  ("Tue 17 Nov 15:57"), never an ISO instant. `facts` carries the exact values.
- **`{n}`, `{m}`, `{k}`, `{o}`, `{t}` and `{p}` are counts**, never names: a list's sentence says how
  many Spaces, orgs, people or knocks, and never which, because those names are others' text.
- **"This computer"** is the neutral word; a host that knows the machine may say "this Mac".
- **"The person"**, never "you" or "your": the sentence is read by an agent and passed on.
- **`{value}`** in a `not_from_person` sentence is injected text of any length: a renderer shows it
  quoted and cut to 60 characters (Security's review, 2026-11-17).
- The verbs are words both sides share, so `said` may name them: "look at it again", "post a
  correction", "sync it first".
- **Changes are said as whose and where, never as went and came:** "{n} of the person's changes
  are on IdeaSpaces now, and {m} from {who} are here". Two-way counts invited the old pair of
  words in AX's test of 2026-11-28.
- **An address is called an address,** never a link that lets someone in.

### The sentences

| Verb | Case | `outcome` | `reason_code` | `said` |
|---|---|---|---|---|
| `write` | saved, not in history | `ok` | — | Saved {name} on this computer, not in history yet. |
| `write` | saved and in history | `ok` | — | Saved {name} and added it to history, on this computer only. *With `history` only:* Added {n} files to history, on this computer only. |
| `write` | partial: written, not staged or not committed | `partial` | a local-effects code | Saved {name}, but adding it to history failed; the file is safe as written, so add it to history again. |
| `write` | the target is an entry | `refused` | `keeps_time` | Not saved: {name} is a post, and posts aren't changed, so post a correction to it instead. |
| `write` | changed since read | `refused` | `changed_since_read` | Not saved: {name} changed after you last read it, so look at it again, then write. |
| `write` | no identity | `refused` | `no_identity` | Not added to history: this Space doesn't have the person's name to save it under yet, so tell the person. |
| `write` | a service address | `refused` | `local_only` | Not saved: write changes only this computer, and {name} is on IdeaSpaces, so post to it instead. |
| `post` | local entry, in history | `ok` | — | Posted to {thread} on this computer and added to history. |
| `post` | local entry, not in history | `ok` | `no_identity` as a warning | Posted to {thread} on this computer, not in history yet: this Space doesn't have the person's name to save it under, so tell the person. |
| `post` | hosted entry | `ok` | — | Posted to {thread} on IdeaSpaces, and everyone in the Thread can read it now. |
| `post` | Thread opened | `ok` | — | Opened the Thread {thread} on this computer. *On IdeaSpaces:* Opened the Thread {thread} on IdeaSpaces, and only the person can read it. |
| `post` | a Thread opened with people | `refused` | `unexpected_field` | Not opened: a Thread opens for the person alone, so open it, then share it with {who}. |
| `post` | a Thread given a place on IdeaSpaces | `refused` | `unexpected_field`, `invalid_field` | Not placed: on IdeaSpaces a Thread goes under another with share, so open it, then share it with request place. |
| `post` | unknown request | `refused` | `unknown_request` | Not done: post adds an entry or opens a Thread, and that request is neither. *It is share's:* Not done: that request changes who can read, so use share. *It is sync's:* Not done: that request keeps this computer and IdeaSpaces the same, so use sync. |
| `share` | shared, to read or to copy | `ok` | — | Shared {name} with {who} to {level}, and only the person can take it back. *After this conversation's sync (`synced: true`):* Synced {name} to IdeaSpaces, private, and then shared it with {who} to {level}; only the person can take the share back. |
| `share` | shared, to collaborate, by the person's press | `ok` | — | Shared {name} with {who} to collaborate: they can change it and take its whole history, which can't be taken back. |
| `share` | shared with a team | `ok` | — | Shared {name} with the person's team to {level}: {n} people are in it now, and only the person can take it back. |
| `share` | shared by an address | `ok` | — | Asked IdeaSpaces to share {name} with whoever holds that address, to {level}; it does not say whether anyone does. |
| `share` | added to a Thread | `ok` | — | Added {who} to {thread}, to read and post, and only the person can take that back. |
| `share` | new to the person, on a Thread | `refused` | `new_to_person` | Not added: {who} is new to the person, so give the person the address of {thread} to send; they knock, and the person lets them in. |
| `share` | placed | `ok` | — | Placed {thread} under {parent}: the {n} people who read that can read and post in this now. *In an org's Space:* Placed {thread} in {name}: its {n} members can find it. |
| `share` | visibility changed | `ok` | — | {name} is private now, and only the people it's shared with can read it. *Public, by the person's press:* {name} is public now, and anyone can read it. |
| `share` | opened to knocks | `ok` | — | {name} can be asked for now: whoever opens its address signed in can knock, and the person lets them in. |
| `share` | knocked | `ok` | — | Knocked at {name} for the person; its owner decides, and nothing wakes this conversation when they do. |
| `share` | taken back | `ok` | — | Took back {name} from {who}, who can't read it any more. |
| `share` | it is only on this computer | `refused` | `not_on_remote` | Not shared: {name} is only on this computer, so sync it to IdeaSpaces first, then share it. |
| `share` | it can't be undone | `refused` | `person_press` | Not shared yet: sharing to collaborate hands over its whole history, which can't be taken back, so the person presses to confirm. *Public:* Not public yet: anyone could read {name}, so the person presses to confirm. *With no window:* Not done yet: it can't be undone, so give the person the page to press on. |
| `share` | who, what or the act not from the person | `refused` | `not_from_person` | Not done: the person hasn't named {value} in this conversation, and only the person says who and what, so ask them. |
| `share` | an agent asked to take back | `refused` | `person_only` | Not taken back: only the person can take back {name}, so tell them. |
| `share` | the day's count is used | `refused` | `limit_reached` | Not shared: today's limit is reached until {until}, and taking back still works. |
| `share` | unknown request | `refused` | `unknown_request` | Not done: share lets someone read, places a Thread, makes public or private, opens to knocks, knocks or takes back, and that request is none of those. *It is post's:* Not done: that request changes what is there, so use post. *It is sync's:* Not done: sharing never syncs, so sync {name} first, then share it. |
| `sync` | status: the same | `ok` | — | {name} is the same on this computer and on IdeaSpaces, so it can be shared as it is. |
| `sync` | status: newer here | `ok` | — | {name} has {n} changes on this computer, in {k} files, that IdeaSpaces doesn't have yet; a share shares it as it is on IdeaSpaces, and a sync puts them there too. |
| `sync` | status: newer on IdeaSpaces | `ok` | — | {name} has {m} changes on IdeaSpaces, in {k} files, from {who}, that this computer doesn't have yet; bringing them in leaves the person's own here as they are. |
| `sync` | status: newer on both sides | `ok` | — | {name} has {n} of the person's changes here and {m} from {who} on IdeaSpaces; a sync makes the two the same. *A file changed in both places:* {name} has {k} files that changed both here and on IdeaSpaces, by {who} there, so tell the person before syncing. |
| `sync` | status: only on this computer | `ok` | — | {name} is only on this computer, so sync it to put it on IdeaSpaces, private, before it can be shared. |
| `sync` | synced, the first time | `ok` | — | Put {name} on IdeaSpaces, private: only the person can read it there. |
| `sync` | synced, after | `ok` | — | {name} is the same on this computer and on IdeaSpaces now: {n} of the person's changes are on IdeaSpaces, and {m} from {who} are here. *Nothing new:* {name} was already the same on this computer and on IdeaSpaces. |
| `sync` | brought in | `ok` | — | Brought {m} changes from {who} on IdeaSpaces to this computer; the person's own {n} changes stayed here and were not sent. *Changed in both places, not overlapping:* Brought {m} changes from {who} on IdeaSpaces to this computer; {k} files changed in both places were joined, since the changes didn't overlap, and the person's own {n} changes were not sent. *Changed in both places, overlapping:* Brought {m} changes from {who} on IdeaSpaces to this computer; in {k} files the person and {who} changed the same lines, so each holds both versions, marked, for the person to choose; nothing was sent. *Nothing new:* IdeaSpaces had nothing for {name} that this computer didn't. |
| `sync` | sent | `ok` | — | Sent the person's {n} changes to {name} on IdeaSpaces; nothing was brought in. *The first time:* Put {name} on IdeaSpaces, private: only the person can read it there. *Nothing new:* IdeaSpaces already had everything in {name}, so nothing was sent. |
| `sync` | not sent: IdeaSpaces has changes this computer doesn't | `refused` | `newer_there` | Not sent: IdeaSpaces has {m} changes from {who} that this computer doesn't have yet, and sending never replaces them, so bring them in first, or sync, which does both. |
| `sync` | not synced: not a Space of its own | `refused` | `not_a_space` | Not synced: {name} is not a Space of its own, so ask the person which Space they mean. |
| `sync` | not synced: a sign-in or a key was found | `refused` | `secrets_found` | Not synced: a file in {name} holds what looks like a sign-in or a key, so nothing left this computer; tell the person which file. |
| `sync` | not synced: the check could not run | `refused` | `check_failed` | Not synced: the check for sign-ins and keys could not run, so nothing left this computer; tell the person. |
| `sync` | stopped: the same lines changed in both places | `partial` | `changed_in_both` | Brought {m} changes from {who} to this computer, but in {k} files the person and {who} changed the same lines, so each holds both versions, marked, for the person to choose, and nothing was sent; sync again once they have. |
| `sync` | not synced: the Space's own settings send it elsewhere | `refused` | `redirected` | Not synced: this Space is set to send its history somewhere other than IdeaSpaces, so tell the person. |
| `sync` | unknown request | `refused` | `unknown_request` | Not done: sync makes this computer and IdeaSpaces the same, says whether they are, brings in what is new on IdeaSpaces or sends the person's own, and that request is none of those. *It is share's:* Not done: that request changes who can read, so use share. |
| `sync` | asked to name someone | `refused` | `unexpected_field` | Not done: sync never changes who can read, so share it with {who} after the sync. |
| `look`, `map` | at a Map's moment, with changes since | `ok` | — | As of {as_of}, this Map's moment, with {n} changes since. *None since:* As of {as_of}, this Map's moment, and nothing has changed since. |
| `look`, `map` | out of reach | `refused` | `out_of_reach` | Not open to this conversation: {name} isn't something you were given, so ask the person for it. |
| any | a retired name | `refused` | `retired_name` | {old} is retired, so use {verb}, which does the same. |
| any | the request is not the verb's | `refused` | `missing_field`, `unexpected_field`, `invalid_field` | *Missing:* Not done: {verb} needs {field}. *Unexpected:* Not done: {verb} doesn't take {field}. *Invalid:* Not done: {field} isn't a value {verb} takes. |
| any | not a verb | `refused` | `unknown_verb` | Not done: that isn't a tool here; the six are map, look, write, post, share and sync. |
| any | not signed in | `refused` | `not_signed_in` | Not done: the person isn't signed in to IdeaSpaces here, so tell them. |
| any | not done on this route | `refused` | `not_here` | Not done: this isn't done from here, so tell the person where it is. |
| any | the service did not answer in time | `refused` | `not_known` | Not known: IdeaSpaces didn't answer in time, so {name} may or may not have changed; look at it before trying again. |
| `map` | `ideaspaces`: Personal, each org, Shared with you | `ok` | — | Listed what the person has on IdeaSpaces: {n} Spaces of their own, {m} in {o} orgs and {k} shared with them, and you can open one once the person names it. |
| `map` | an org's Spaces (`hostname:`, `team`) | `ok` | — | Listed {n} Spaces in that org, and you can open one once the person names it. |
| `map` | an org's people (`kind: people`) | `ok` | — | Listed {n} people in the person's team, {k} of them without a handle yet, and you can share with one once the person names them. |
| `map` | what a person shared (`person:`) | `ok` | — | Listed {n} items {who} shared with the person and {m} Threads they are both in, and you can open one once the person names it. |
| `map` | a list asked for by a listener or a launched child | `refused` | `no_lists` | Not listed: only a conversation with the person sees what is on IdeaSpaces, so work from what you were given and say in your reply what you would need. |
| `look` | who can read this item (`access` filled); *not managed:* `access: not_checked` | `ok` | — | *Private:* {name} is private, and {n} people and {t} orgs can read it, with {p} knocks not yet answered. *Public:* {name} is public, so anyone can read it, and {n} people and {t} orgs have their own access too. *Not managed:* Who can read this isn't shown, because the person doesn't manage it. |

A list's sentence gives counts and never quotes a listed name (rule 2), and it ends by saying that
seeing is not reaching (rule 1), so the agent asks before it opens anything it only saw listed.
`{who}` there is the handle the request started from. `no_lists` breaks the "tell the person" rule
on purpose: a listener or a launched child has nobody present to tell, so it says what it would
need in its reply. The `access` sentence names the item only when the person manages it; an item
the person does not manage is "this", because its name is others' text. `who_not_a_handle`,
`access_invalid` and the `list_*` codes are problems `check_answer` finds in a host's answer, never
an answer an agent reads, so they have no sentence.

### The six descriptions

Each description opens with the act in the person's words, and a second line says what the tool
does so the agent need not do it. Neither line carries a word from the list below: what an agent
reads in a description it passes on to the person as it passes on an answer (AX, 2026-11-16 and
2026-11-28). The word check runs on both.

| Verb | First sentence | What it does, so you need not |
|---|---|---|
| `map` | See what is where: a folder, a Map, a Thread, everything the person can reach on IdeaSpaces, or who is in the person's team; and add to or take from a Map. | Reads the files on this computer, and a Map pinned to a moment as of that moment; adding to and taking from a Map change its file and nothing else. |
| `look` | Read one thing at the depth you ask for: a Note, a folder, a Thread, a post or a Map address, on this computer or on IdeaSpaces, and who can read it. | Reads this computer or IdeaSpaces, and never changes anything. |
| `write` | Change any file on this computer, and add a set of files to history when you say so. | With history, exactly those paths become one entry in history, the person as its author and you beside them; nothing leaves this computer. |
| `post` | Add to something that keeps time: a post in a Thread, or a new Thread of the person's own; to bring people in or place a Thread under another, use share, and to put a Space on IdeaSpaces, use sync. | A post is one new file, added to history on its own. It never changes who can read. |
| `share` | Decide who can read what is on IdeaSpaces: share with a person or the person's team, add someone to a Thread, place a Thread under another, make public or private, or open to knocks; for something only on this computer, sync it first. | Works only on what is on IdeaSpaces, and never syncs. What can't be undone, sharing to collaborate and making public, waits for the person's own press, and taking back is the person's alone. |
| `sync` | Keep a Space the same on this computer and on IdeaSpaces: say whether it is and what differs, by file and by who; bring in what is new on IdeaSpaces; send the person's own; or both. | The first time puts the Space on IdeaSpaces, private, with its past; it checks for sign-ins and keys before anything leaves, overwrites nothing, and never changes who can read. |

### Words `said` never contains

No `said` sentence and no line of a description contains these words. They match whole words,
case-insensitively, so each form a sentence could use is listed. The list is
`SAID_FORBIDDEN_WORDS`, exported from the package root, and every `check_answer` vector uses it.

- **Git, and its acts:** git, commit, commits, committed, committing, uncommitted, push, pushes,
  pushed, pushing, unpushed, pull, pulls, pulled, pulling, fetch, fetched, fetches, fetching, merge,
  merges, merged, merging, rebase, rebased, rebasing, branch, branches, checkout, clone, clones,
  cloned, cloning, stash, stashed, diff, diffs, fork, forks, forked, forking, squash, amend, amended,
  revert, reverted.
- **Its places:** staged, staging, unstaged, untracked, worktree, HEAD, repository, repositories,
  repo, repos, remote, remotes, upstream, origin, detached.
- **Its ids:** sha, hash. A run of seven or more hex characters with both a digit and a letter is
  refused by the check on its own.
- **Not the person's word for where things live:** Vault, Vaults. The word is Space.

"HEAD" matched case-insensitively also keeps out the plain word "head"; no sentence here needs it.
"Repo" is in the list because the person's word is Space: a Space on IdeaSpaces is still a Space in
what the person reads, whatever the service calls it. "Fork" is in the list because the person's
word is copy. "History", "sync" and "copy" are the person's own words and are not in it.
