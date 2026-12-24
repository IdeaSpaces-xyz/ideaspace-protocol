---
name: The Ideaspace Spec
summary: >
  A simple, shareable, traceable piece of brain — and the fixed, platform-neutral
  shape that makes it so. Knowledge in `.md` files, how-to-work in `_agent/`,
  opaque extension containers, and git carries identity and history. Any
  conformant Repo. The base layer gives awareness and safe local effects; skills
  carry intent and judgment.
---

# The Ideaspace Spec

> **A simple, shareable, traceable piece of brain** — and the shape that makes it so. An agent that knows this shape can inhabit any conformant Repo: orient, navigate, work, with no bespoke instructions.

A Repo is a folder of Markdown under git. Knowledge accumulates as `.md` files; how-to-work lives in `_agent/`; optional payload lives in opaque extension containers; git makes it shareable and carries who-did-what. The shape is fixed so it is *predictable*: drop a conformant agent into a conformant Repo and it already knows where to look. This document names no platform — a Claude Code agent, a Pi agent, or a third-party tool all read the same shape.

A **Space** is the shared place a person or a company works in: their own Space, or a Company Space. It was called a Vault until 2026-11-14. A remote Space is a hosted repository whose Map names its main Thread. A Space holds its why, its Map and its own Notes; it points to Repos, Threads and Notes. The people and agents who work there are its members; membership comes from grants on the Space. Sharing a Space shares awareness, not access: being in a Space never grants its content, and pointers never grant access. A **Map** is a view: pointers into Repos, Notes, Threads and agents, each with a depth and, for a moment, a pin. It holds no content and grants no access to what it points at; each content owner grants access separately, and a reader without access can ask for it through a knock. A Map is not a Space, and a Space is no longer a lens. A Space is a thin layer on top of repositories: its why, its Map of pointers at depth, and its own Notes. Locally and on a host it is the same folder, moved by push and pull. Syncing a Space moves that layer; what its Map points to is read or fetched separately, at the depth the Map gives, under each thing's own access. Its main Thread, when hosted, is live, not synced.

A remote Space takes the repository shape below; being a Space adds no loading rule to it. Existing API names that use `Space` for repository context, `vault` for a Space's ownership, or `space` for the grants on its Map remain compatibility names; this clarification changes no format or loading rule.

Three properties, three pillars:

- **Simple** — one fixed shape, the same at every scale. Nothing new to learn as you go deeper. → [The Shape](#the-shape)
- **Shareable** — content travels, awareness stays local. The boundary is explicit. → [invariant 7](#the-shape)
- **Traceable** — every change carries who made it and when. → [Identity](#identity)

This is the **base layer**. Knowing the shape *is* awareness; its local-effect boundary makes the mechanics of maintaining that shape portable. Deciding when and why to act — capturing, reflecting, growing the space — is the job of [skills](#two-layers).

---

## The Shape

**1. Position.** Every content directory is a position, and every position presents the same way: **summary → surface → children.** The *surface* is the one Note that says what this place is, for everyone (human and agent) — a directory's surface is its `README.md`, a repo's is its root `README.md`, a lone `.md` file is its own surface. Reading surfaces along a path is how you orient: general at the root, specific as you descend. A leading-underscore extension container belongs to its containing position rather than becoming a content position itself; its recognized convention decides what, if anything, a reader loads beneath it.

**2. Base repository roles** at every position:

- **Knowledge** — regular `.md` files outside extension containers. What we know. This is what accumulates and travels.
- **Agent context** — the exact `_agent/` folder. Offered terms and working practices. Read through one selected Foundation or Agreement frame, never searched; absent entrypoints leave floor orientation.
- **Ordinary material** — other files and directories. Legal repository content with no universal protocol interpretation.
- **Extension payload** — descendants of any other `_`-prefixed directory. Opaque to the base reader: not a position, Note, surface, searchable knowledge, summary source, or ambient context.

`README.md` describes the position for everyone; `_agent/` instructs the agent. A named extension may give its own payload a role without changing these base categories.

**3. The `_agent/` contract.** During Agreement migration, `_agent/foundation.md` and
`_agent/agreement.md` are alternative entrypoints. A caller MAY select `foundation` or `agreement`.
Exactly one available source selects automatically. When both resolve, the protocol requires an
explicit choice and returns `contract_choice_required`; it never merges them or chooses precedence.
An explicitly requested missing source returns `contract_source_unavailable`. The unselected
entrypoint contributes neither body nor summary. Selection loads offered meaning—it proves neither
consent nor authority.

Foundation is the frozen compatibility arm. It retains the five names and current behavior:
`foundation.md` scopes one Repo; `guide.md`, `purpose.md`, `now.md`, and `next.md` layer along the
path; every ancestor remains visible while the nearest instruction wins. Missing Purpose or Now is a
drift signal. Existing Foundation rendering stays reproducible while consumers migrate.

Agreement is the candidate arm. Every `agreement.md` on the path from the filesystem root to the
position loads, outermost first, in full up to the size limit (invariant 4). Other direct
`_agent/*.md` files load at summary; the protocol gives names such as Guide, Purpose, Now, and Next
no special meaning in this arm. An Agreement MAY load a direct sibling Markdown file in full through
`context.full`:

```yaml
---
context:
  full:
    - purpose.md
---
```

Entries MUST be unique direct Markdown basenames relative to that `_agent/`. Absolute, nested,
traversing, globbed, remote, entrypoint, directory, symlink, and missing targets are invalid. A reader
returns `contract_invalid` rather than a partial frame.

Optional subfolders include `skills/` (flat `<name>.md` or [Agent
Skills](https://agentskills.io)-style `<name>/SKILL.md`), `perspectives/`, and local per-agent records.
Skills load as name plus description; the set composes along the path and a deeper same-named skill
shadows its ancestor. A skill id is 1–64 lowercase ASCII letters, digits, or single hyphens, with no
leading, trailing, or consecutive hyphen. Its frontmatter `name` MUST equal that id.

A root entrypoint (`_agent/agreement.md`) MAY reference the Agreement repository describing the
convention it adopts via the optional `agreement` frontmatter field, using the
`<kind>:repo:<root_node_id>` coordinate grammar (or bare `repo:<root_node_id>`):

```yaml
---
name: Agreement — Integrator
summary: TypeScript engineer for the developer-facing stack...
root_node_id: n_9ffe8bb354f1b10b6fbb059e
agreement: agent:repo:n_0935a5df1f883eeb60bcdfbb
---
```

The reference is a declaration of what convention or kind of place it is, not consent, access,
authority, or a network fetch. Readers surface the reference on the awareness manifest, and
listeners choose which conventions they recognize and how to project them. Standard public reference
examples include the Agreement convention itself (`convention:repo:n_3226f849f85239cb3b996ae0`,
self-referencing), the Agent kind (`agent:repo:n_0935a5df1f883eeb60bcdfbb`), the Knowledge kind
(`knowledge:repo:n_f1511280efecd7fcff155152`), and the Connector kind
(`connector:repo:n_0f751b3a0d17b9028f87f8f3`, Proposed).

A **connector** is a repository whose root Agreement declares the Connector kind. It describes one
outside service a person's agents reach and the sign-in that service needs. Its shape, the kind
version and the three declarations a host acts on (`get`, `sign_in`, `run`) are in [`schema/connector.md`](schema/connector.md),
with vectors in `conformance/connector/`; the kind's own repository explains them to builders. Wherever a connector is read, two promises hold. **A
connector never holds a credential:** it declares the sign-in it needs, and nothing in the
repository is the secret. **Its custom fields hold questions, never answers:** one person's values
stay with that person's connection and never travel with the repository. A connector is pinned by
its `root_node_id` and a commit, and a different `root_node_id` is a different connector.

**4. Fractal.** `_agent/` may appear at any position. In Agreement mode, every Agreement on the path
from the filesystem root to the position loads, outermost first, whichever repository holds it. The
nearest Agreement carrying `root_node_id` starts another Repo: it sets the root that writes and
identity use, and it does not stop loading. Without identity the Git root is the root; outside Git, the
outermost Agreement on the path. A Repo whose own entrypoint is Foundation keeps its legacy scoping and
layering, and takes no Agreement from above.

**5. Representation and placement.** `summary | children | full` says what representation was loaded.
`head | history | tail` says where an awareness item belongs in the prompt. Map depth remains a
disclosure ceiling, and actual context-window residency remains private Process state. Prompt
placement is not Map data and is named `placement`; legacy `level` already names a filesystem
composition position. Loaded agent-context entries carry source, representation, exact-byte
revision, and placement. The revision always hashes the exact file bytes, so a summary entry and a
full entry of the same file share it. An Agreement loads in full as the caller's own frame and at
summary by default as a reference read (see Content focus).

A successful ambient Content-awareness manifest MAY render in full, by explicit canonical section,
or by `head | tail` placement. Placement selection MUST derive section membership from the
manifest's typed item placement, preserve canonical order within each result, and apply as an
intersection when an explicit section filter is also present. Head and tail are disjoint; activity
MUST appear only in tail. The canonical full render is the head render followed by the tail render,
omitting an empty side and separating non-empty sides by the normal section break. This selection
does not change manifest data, Map members, or private runtime residency. The ambient head and the
canonical full render MUST omit recursive Markdown counts from the Tree heading and directory rows:
count-only changes are volatile and MUST NOT change the cache-stable head. The typed Tree retains
those counts, and an explicit Tree section or focus read MAY render them. `history` remains exclusive
to the separate focus renderer.

A **Content tail** is the one composition of the volatile register a local harness renders after the
head, closest to action. Its order is fixed: local **State** (branch, upstream, working tree, captures
awaiting commit, untracked knowledge files; `placement: tail`), then caller-owned handles in producer
order, then the manifest's tail sections, then the open Change line last. When State is present it
supersedes the manifest's compact Git line, so the same facts never render twice. The manifest may be
absent; the tail then carries only local inputs. Handles and the Change line are harness state the
protocol orders but does not define. Two conforming harnesses MUST render byte-identical tails for
equal manifest, State, handle, and Change inputs.

A **Content focus** is the bounded reference form of a later read. It resolves one target position,
including a local standard `_threads/` Thread folder, README, or post and an exact `_agent/` position,
under the same explicit Foundation/Agreement selection rules, but it MUST NOT accept, return, mutate,
or extend the caller's composed contract stack. Its `contractRole` is always `reference`: target
agent context is read, never composed as caller authority. It returns only the target position, a
Content tree at depth one, the selected target agent context, and skills; every returned awareness
item has `placement: history`. A reference read loads every selected Agreement at `summary` and
does not expand `context.full` declarations, unless the caller requests `agreement: full`; then the
nearest Agreement (the target's own) and its declared full loads load in full and ancestor
Agreements stay at `summary`. A summary Agreement renders with its portable path and a fixed line to
read it in full before writing at the target. Ambient awareness of the caller's own position is
unaffected: its Agreements always load in full. Foundation keeps its compatibility
representations; floor remains valid. Activity, Git state, drift,
and direction warnings do not enter a focus. A conforming renderer emits one deterministic focus
block so a caller can retain its head once and append one reference block per explicit focus read.

A **Content look** deepens exactly one local Markdown Note or directory, including the standard
`_threads/` Thread folder, its README and posts, and exact `_agent/` files or directories, under that
reference-only frame. Other extension payload and reserved Git state remain opaque. Its requested
depth uses the five Map rungs: `name` returns the Layer-1 or filename label (a Thread post may fall
back to its id); `summary` returns Layer 1 or the first meaningful body line; `surface` returns the
Markdown or README body; `children` returns Markdown ATX headings or direct directory child handles;
and `full` is equivalent to surface for a Markdown file or returns surface plus direct children for
a directory. Thread folder children are direct posts in deterministic filename order with names,
available summaries and each post's own `post: { id, kind, author? }`, **not** post bodies or an
unbounded timeline. A Thread post target carries the same `post` at every rung, so a reader can cite
the id a reply or a correction names, whatever the filename. Thread post looks surface warnings naming malformed fields; a folder's `children`/`full` look reports warnings found while enumerating direct posts. Warnings belong to the returned representation and its revision. Surface and children are sibling
facets: requesting children does not load the surface. `README.md` is a directory's surface, not
one of its children. Directory `children` and `full` requests default to 50 handles (or an explicit non-negative limit),
report the total eligible direct handles, and return a cursor for the next page when capped. A
caller MAY request `order: older|newer` (default older) and resume with `since` set to the prior
page's `nextCursor` (an exact child filename); a missing filename refuses instead of restarting
at page one. A Thread
folder orders direct post filenames by code unit; an ordinary Content tree keeps directories
before Markdown files, each in code-unit order. Exact `_agent/` directory children now use that
code-unit order too, replacing their earlier locale-aware tie order. The cursor is local to that directory and order,
not a Git pin or an authorization grant. A working tree may change between pages; when the
last-shown filename disappears, a reader refuses the stale cursor and the caller restarts from
page one. A pinned commit holds one stable page sequence. `full` includes just the selected surface and those
direct handles, not descendant surfaces. This is a depth and handle bound, not a Markdown byte cap.
Every target fact has `placement: history`; the applicable Agreement/Foundation frame remains
`contractRole: reference` and contributes no ambient tree or caller authority.

A Content-look result carries a rootless projected member with portable position, requested depth,
and observed disclosure. A consumer adds a Map root ordinal only after independently establishing a
clean, pinned, identified root; local-only, dirty, unborn, ignored, or invalid targets remain useful
projections and MUST NOT masquerade as portable Maps. The representation revision hashes exactly the
semantic target representation returned, excluding private path, placement, and the requested depth
field. A page changes the returned child list, total/shown/next cursor and omission count, so it
deliberately changes the representation revision.
The operation performs no network access, fetch, identity minting, write, Git mutation, or caller
position change. A Map position under `_threads/` or `_agent/` may be resolved at its authored pin
before the same local reader runs; Map membership grants no filesystem authority. The language-neutral
contract is [`schema/content-look.md`](schema/content-look.md), with named-extension vectors in
[`conformance/thread-reader/manifest.json`](conformance/thread-reader/manifest.json).

A folder with neither entrypoint remains valid at the floor: bounded Content orientation with no
agent terms. Exact `_agent/` is optional for base Content conformance; adding an entrypoint adds a
selectable frame.

**6. Underscore is the extension point.** Exact `_agent/` is core ambient agent context. Every other `_`-prefixed directory is a non-knowledge extension container, including case lookalikes; the first such directory owns its whole subtree, so descendants never regain a base role. The rule applies to directories, not files that happen to begin with `_`. **An agent quietly ignores any extension it does not understand.** This is the portability guarantee: a space can carry features a given agent has never heard of, and that agent still inhabits it correctly. The pure language-neutral classifier is defined in [`schema/repository-path.md`](schema/repository-path.md) and proved by [`conformance/extensions/manifest.json`](conformance/extensions/manifest.json).

Exact `_assets/` is the first standard extension: referenced supporting payload that travels with knowledge but is never loaded ambiently or searched. A repository MAY name its identity image (a repo's icon, an agent's avatar, a person's portrait) with one optional `image: _assets/<file>` field in its root `README.md` front matter, resolved by the same rules from `README.md`: PNG, JPEG or WebP (not SVG, in this version), at most 256 KiB, inside the root after symlinks, and bytes that match the extension. An image that fails a check is reported and readers show their default; it never invalidates the repository (see [`schema/assets.md`](schema/assets.md#identity-image)). Exact `_threads/` is the second standard extension: collaboration threads with immutable dated posts, thread Agreement, curated README lens, and root-relative Map pointers. A Thread's place in the tree is `parent`, one post reference on a post (`post:msg_…`, a canonical post path, an addressed post `post:@<root>//…`, or a bare alias of the first two): the opening post's `parent` is the Thread's immutable origin, and the current parent is the `parent` of the newest post that carries one, then the Thread Agreement's, then the origin; readers report where it came from and show the origin beside a current parent that differs from it. What a Thread is about or grew out of is `about`, any number of open typed links (`note:@<root>//<position>`, `repo:n_…`, …) that never make a tree edge. A legacy `attached_to` reads as `parent` when it names a post and as `about` otherwise, and writers write both during the compatibility window (see [`schema/threads.md`](schema/threads.md#where-a-thread-sits-and-what-it-is-about-parent-and-about), vectors in `conformance/threads/parent.json`). A Thread has no pin field: a pinned Map coordinate supplies its authored root SHA, otherwise the caller selects an explicit root snapshot. Readers resolve only against those supplied roots and pins, report missing or duplicate matches without guessing, and derive the same reverse child link from either form; this is not an ordinary Note subject binding or a hosted lookup. Any post may name who it asks in an optional `to` field (one name or a list, claimed like `author`), which grants, notifies and restricts nothing (see [`schema/threads.md`](schema/threads.md#who-a-post-asks-to), vectors in `conformance/threads/addressees.json`). A Thread's **current Map** is the Map of its newest post that carries one, whatever its kind: a Map belongs to the post it was posted with, a post without a Map never replaces it, a Map that fails to parse is skipped and named, and a reader that stops at a lookback cap or a partial read says so and falls back to the opening post's Map (see [`schema/threads.md`](schema/threads.md#the-current-thread-map), vectors in `conformance/threads/current-map.json`). The ordinary Note frontmatter JSON Schema MUST NOT be applied to Thread Agreements; a Thread Agreement's parsed leading YAML frontmatter is governed by the separate `schema/thread-agreement.schema.json`, with attachment grammar and plain-Markdown absence specified by `schema/threads.md`. Every new Thread post writes an ISO instant in optional-for-legacy `date` frontmatter using the same instant as its file-name stamp; readers prefer the field, accept legacy date-only values, fall back to a valid filename stamp when absent, and never reject a post solely for a malformed date (see [`schema/threads.md`](schema/threads.md)). A Thread-aware look MAY select a post by `msg_` id inside one named Thread or the caller-supplied
root's `_threads/`, without substituting a different root or HEAD. A full id resolves by equality;
an eight-hex `msg_` prefix matches only at a hyphen boundary. Zero matches are `unresolved`,
multiple matches `ambiguous`, never a first match. The address
`@<root>//_threads/<thread>/msg_<id>` is a read-time selector for that post at the Map's authored
pin or explicit HEAD, not an invented file or a new authority. Post frontmatter is field-tolerant: invalid optional fields (`map`, `references`, `supersedes`, `parent`, `about`, `attached_to`, `in_reply_to`, `date`, `kind`, `mark`, `closed`, `to`, `written_by`) are dropped with diagnostic warnings while the post stays valid. Only unparseable frontmatter or a missing/empty `id` makes a post unreadable. An empty Thread with no post files permits creation of its first post. An existing unreadable opening post makes the origin unknown and refuses writes until a Thread writer repairs it with an explanatory commit. Any other unreadable post warns but does not block writes. **Posts set the Thread's state** by one rule: the current value of a state field (`parent`, `about`, `closed`, the current Map, and a `reframe`'s `name` and `summary`) is the newest readable post's, and an unreadable post newer than that one is named, never guessed at; `closed` is the one named exception and reads `unknown` then, because writers act on it. `closed` is a boolean field (`true` closes, `false` reopens); a closed Thread accepts one post, the one carrying `closed: false`, and a writer refuses every other until then; a legacy `kind: closure` reads as `closed: true`. A snapshot is a post that carries a Map; a legacy `kind: snapshot` without one is kept and warned `snapshot_requires_map`, naming the post and `map` field, and never replaces the current Map; an empty valid Map counts, any kind MAY carry a Map, and tags remain labels. A `reframe` is the one kind whose `name` and `summary` are the Thread's own. Unknown post `kind` values are valid and preserved in the reply DAG. Posts with `kind: mark` fold onto their target post out of the linear timeline, subject to retraction by `correction` with `supersedes`. **Who wrote a post** is the firefly its `written_by` names when it names one, else its `author`: the post keeps both facts, the person in `author` and the firefly in `written_by`, and for "who did this" a reader takes the firefly when one is named. Marks fold by that writer, so two fireflies that write for one person keep separate marks, and for who did this a firefly's post is the firefly's and not its person's. The person still signs it and answers for it: whose Map counts for reach stays with `author`. Whose writing ends an ask reads the writer: a firefly's post ends an ask to its person only as a tick, a `done` mark on that one ask. **Where an ask stands** is one reading for one reader, by the names the caller supplies: a post that names the reader in `to` and that the reader did not write is open until the one asked answers it, the asker withdraws it, or the Thread closes. It reads `withdrawn` when the asker marks it `withdrawn` (a `mark` on the ask, on the ask's sign-in, by the ask's own writer or the person who signed it; nobody else's withdraws it; the asker's correction of an ask keeps it open, is not a second ask to a reader the ask already names, and a reply to the correction answers it; `done` and `withdrawn` are the only mark values with a meaning of their own; a caller may read asks written before its own cut-over instant by 0.35.0's rule), else `answered` when the reader wrote a post whose `in_reply_to` names it (a reply or a mark of any value; nothing else they write ends it, and 0.35.0's rule, any later post of theirs, is replaced) or their firefly ticked it off (a `done` mark on that ask, signed for them, whichever firefly wrote the ask; never where the caller says only the reader ends asks), else `closed` while the Thread's `closed` reads `true` (never while a newer post that can't be read leaves it `unknown`), else `open`; delivery and waking stay a host's. A Thread's `README.md` is a view of that state, rewritten by writers from the posts; its `_agent/agreement.md` is the one hand-kept file. Its optional aware-reader contract is separate from the base boundary; other extensions (`_access/`, `_conversations/`, …) may define different semantics. A named extension publishes its exact name and placement, payload, authored references, unaware behavior, portable operations and vectors, and any internal format evolution as a separate readable contract; this documentation boundary creates no registry, manifest, package, or loader. The language-neutral authoring guidance and standard examples (`_assets`, `_threads`) are in [`schema/extensions.md`](schema/extensions.md), [`schema/assets.md`](schema/assets.md), and [`schema/threads.md`](schema/threads.md).

A Thread reader keeps valid Map members when one member is malformed and names the dropped member; a non-member Map error drops only the Map projection, never the post. Anonymous marks are not one author and do not deduplicate against each other; only a `correction` can retract a mark. The opening-post typed-link grammar and the Agreement's post-only grammar are intentionally different (see `schema/threads.md`).

**Time is something a folder keeps.** A Thread keeps it by placement. Any other folder keeps it when its own `_agent/agreement.md` declares `keeps_time: true`; then its direct Markdown files that declare an `id` are entries, read by every rule above (immutable, ordered by filename, the reply DAG, corrections and marks, entries setting state, the current Map), and its files without an `id` are ordinary Notes, outside the timeline and never a diagnostic, so turning time on for a folder of Notes changes nothing on disk. Three selections read any such folder in time: `as_of` a cursor (the entries at or before it, and the state they alone set), `since` a cursor (the entries after it), and `newest` (the last `n`); a cursor is an entry, by filename or id, or a moment, and an entry a moment cannot place is named `undated`, not guessed. A Content look pages such a folder and selects an entry by id as it does a Thread. The contract is [`schema/time.md`](schema/time.md), with vectors in [`conformance/time/manifest.json`](conformance/time/manifest.json); every Thread vector passes through the same operations, and again on a folder that is not `_threads/`.

**7. Awareness ⊋ content.** The working tree can hold more than the space commits — other repos (code), drafts, scratch. `.gitignore` is the allowlist that splits them:

- **Shared** — committed or already tracked. Travels to anyone you share with. A later ignore rule does not make tracked history local again.
- **Local** — untracked and gitignored. Private to this machine: code repos, drafts, work-in-progress.
- **Per-agent** — `_agent/<agent-id>/`, gitignored. What one agent noticed, learned, plans. Agents read each other's; each writes only its own.

**Awareness is local; only content travels.** A handshake can durably point only to *shared* content — a pointer into a gitignored code repo is real for you, dangling for whoever clones. Same brain, different peripheral vision.

---

## The model

The seven requirements above are all an agent needs to conform. This is the model that explains *why* they are enough — why it is **one** shape at every scale, not a pile of special cases. Rationale, not conformance; an agent that never reads it still inhabits any space correctly.

- **One shape, three stages.** A Note, a folder, and a repo are the same idea expanding, not three kinds of thing: a Note grows children into a folder; a folder earns its own sharing boundary as a repo. The shape — *summary → surface → children* — is identical at every stage.
- **Depth is elaboration.** A child answers "what do you mean?" about the surface above it; the tree is a crystallized conversation, depth the record of what's been asked and answered. Grow a layer only when someone needs to ask — disclose depth on demand, close it when it would crowd attention.
- **Inspection is progressive disclosure.** Within one Markdown surface, deepen as `summary → outline → selected section → full document`; stop at the first sufficient rung. Portable outline inspection uses ATX headings, ignores headings inside fenced code, and makes duplicate section names explicit rather than guessing. The language-neutral reader contract is [`schema/markdown-inspection.md`](schema/markdown-inspection.md). This is a reader capability, not a new repository-conformance requirement.
- **Collections vs elaborations.** Two parent→child relations read differently: *elaboration* — heterogeneous children each deepening the surface ("what do you mean?"); *collection* — homogeneous children each instancing one kind ("such as?"). An optional `_agent/schema.md` lets a collection declare its instance shape — the `.gitattributes` of the protocol: in-tree, path-scoped, composing along the path, gracefully ignored. It is **guidance, never validation** — a mismatch is a drift signal about the writer and a promotion signal for the Note, never a rejected write. Schema tends toward validation and validation toward rejection; refusing that slide keeps it an agreement, not a type system.

---

## Maps (provisional opt-in layer)

A knowledge Note MAY carry an optional `map` frontmatter block: ordered addresses with optional
Git pins and representation ceilings, with its Markdown body serving as the human-readable legend. The
block adds a navigation layer without changing the repository model. A reader that does not
understand Maps ignores the block and reads the Note; an invalid block is projection drift, not a
base repository-conformance failure. A curated Space Map MAY designate its Core Thread by the
optional `core_thread` frontmatter field (and **not** a `coreThread` alias), the Space's main
Thread. Its value is a hosted Thread's address, `thread:x_<id>`, or a path. A hosted address is
one end only: a host or client takes that Thread as the Space's main Thread only when the Thread
also names this Space as its home, as its host records it; otherwise the address in the Map is a
claim, and nothing is shown, read or shared on it as the main Thread. A path is relative
only: to the checkout root for a Map inside Git, or to the Map note's folder outside Git, and
names an ordinary `_threads/<thread>` folder inside that base. Portable syntax and resolution
rules are in [`schema/maps.md`](schema/maps.md); actual realpath containment and Thread existence
are the reader's responsibility, and finding and admitting to a hosted Thread are the host's. An
invalid optional reference does not invalidate the Note or its generic Map projection, so a reader
that knows only the path form ignores an address, and a Map never grants access to an unrelated root.

Repository-position members use a root index and canonical repository-relative position, including exact `_agent/` context at the root or beneath a branch and the standard `_threads/` extension. `_agent` members use the same five depth ceilings and pinned-root semantics as Notes; membership selects a view, never grants read authority. `_assets/`, unknown underscore extensions, `.git`, absolute and escaping paths remain invalid as position members. An optional depth
name is `name`, `summary`, `surface`, `children`, or `full`. Roots MAY carry a full commit pin and are addressed by an absolute canonical `/repos/{root_node_id}` web URL, portable
`root_node_id`, or both. A shallow Space Map without pins or depths points to the latest committed state at a depth chosen by its reader; even a mixed Map with some pinned roots remains a live Space Map. A Thread-post or conversation Map intended to capture a moment requires all root pins and position-member depth ceilings, enforced by its attaching consumer, not by generic Map parsing. Production URLs use HTTPS; loopback development URLs may use HTTP. Open external members reuse the `<type>:<id>` address grammar (such as `repo:<root_node_id>`,
`person:<id>`, `agent:<id>`, `thread:x_<id>`, `hostname:<host>`, or `https://...`) and carry at most name/summary
representation; they introduce no member taxonomy or provider registry. Declared depth is a
disclosure ceiling, never access. An address member MAY carry an optional opaque `revision` string
(such as `n_<24hex>` matching the latest posted Note) for equality-only change check-in; it carries
no Git Merkle proof, local ordering, or implied read authorization.

A root MAY carry a `name`, local to its Map. A position address names one root and one position as
a string: `@<root_node_id>//<position>` is canonical and valid anywhere; `@<name>//<position>` is
valid only alongside the Map that names the root; `//<position>` names the reader's own root. A name is
1–64 characters of `A–Z a–z 0–9 . _ -`, starting with a letter or digit, never in root identity form,
and unique in its Map. Names compare exactly, and a root without `name` answers to a reader-known default such as its hosted slug
or Agreement name. Resolving an address against a Map is pure; a root absent from the Map, or an
unknown or ambiguous reference, is a typed result, never a path.

**A Map can be about anything.** A Map is about what its carrier is about: the Note or entry whose frontmatter holds the `map` block. A Note is about its `about` links when it declares them (one typed link or a list, the same field and parser as a post's `about`; the legacy single `attached_to` reads as one link when no `about` is present) and about itself when it declares none; a post's Map is about its Thread, and the Thread is about its `about`. So an entity carries its own Map (a Note's `map` block, a folder's or a repository's `README.md`, a Thread's current Map), and anything that cannot carry one, or that someone else describes, gets a Map **beside** it: a Note with `map` and `about` naming it (`note:`, `folder:`, `file:` followed by a position address, `repo:n_…`, `thread:x_…`, a post reference, a page's URL). About is declared, never inferred from membership or a filename, and grants nothing. A reader finds a beside Map by matching `about` among Notes it already holds; the protocol defines the match (`sameEntity`, `aboutMaps`) and no index, scan or fetch. The Thread opened from an idea carries the idea's Map, pinned, as its opening Map, so the invited person and their firefly read the same Map first. A Thread's Map holds the other players in the member language that exists: a person as `person:@<handle>` (a handle by shape, never an email or a display name; a pending invitation is a count, not a member), a firefly as its repository, pages, Threads and orgs as their addresses; inviting someone adds them to it, after the service confirms who, and a member seen in a Map never counts as named by the person. For reach, only the newest Map from the person's own side counts, and an invite builds on that Map; a Map posted by anyone else is read as a list when it is read (handles only, names one line and marked `by_others`), never reach; an `about` link is an address or nothing, free text and unknown types dropped; a knock Thread's `about` is set by the service from the item knocked on, and its opening Map carries only the landing's title and summary, never the item's own Map. Content look reports `about` and the carried `map` from `summary` upward. The contract and its vectors are [`schema/map-about.md`](schema/map-about.md) and [`conformance/maps/about.json`](conformance/maps/about.json); provisional, v0.34.0.

Either member form MAY carry observed `disclosure.name` and `disclosure.summary`, distinct from
curator-authored top-level labels. Declared depth remains a ceiling, not requested or observed detail;
a name-only ceiling forbids an observed summary. Preserving the view fixes supplied disclosure,
not live entity state. Query operations and requested detail stay outside the Map.

The same stateless shape serves a projected view and a preserved selection. A pure builder validates
and normalizes selected roots/members; it does not resolve them or sanitize unknown fields. A local
Content tree projects in producer order to repository-position members: observed names and summaries
become member disclosure, while prompt placement, kind, counts, omissions, private checkout paths,
sync state, and harness roles remain presentation data outside the Map. Thin working-set and catalog
roots use position `.` when an exact root ordinal exists or an already-existing address when it does
not. Missing identity, unborn HEAD, dirt, remote unavailability, or an unresolved handle MUST NOT
cause identity minting, fetch, upload, publication, or repinning; the producer omits the portable
`map` block and may retain a useful local rendering.

The version-one access contract is [schema/access.md](schema/access.md). Its vocabulary reference
is **The access pattern across surfaces**, version one (2026-11-07), **The words of access**;
this spec does not maintain a second display vocabulary. Machine relations are discover, view,
history (separate past-version browsing), comment, edit, fork, pull and reshare, plus ownership.
Editor changes the current state, implying comment and fork but neither Git access nor history.
Git fetch and push require edit plus pull on the Repo root; pull implies history. Scope never grows.
Company content Editor includes sharing.

A Space's Viewer views its Map, its Editor adds items, Allow sharing adds people; no grant on a Space
gives access to the content its Map points at. Being in a Space is access to its Map, not to its
items. Company membership gives discover
only; a removable org Viewer grant is written when a company Repo is created. Repo ownership
defaults to the Space's owner unless transferred, and the Repo owner owns everything below it,
without Note-level overrides. Agents own nothing. Conversations remain human-owner-only, with
no grants or export. Hosted Threads have no Editor, copying or export. Local Threads inherit as content.

The pure check takes supplied facts and complete derived ancestors. For an agent session it
intersects person rights, agent grants and consented allowed acts inside the evaluator. Relations
are positive only; branch closing is reserved for 1.1. The answer is allowed, missing relation and
whether a knock is allowed; without discover it is indistinguishable from a missing object.
List agrees with check; who returns paths under a sharing/owner gate. The access contract and
language-neutral vectors define their complete inputs and outputs. No evaluator engine is chosen.

Map depth is a representation ceiling, never access. Pull targets only a whole Repo; fork takes
current state without history. A Space's Map shows every item in the Space the person can discover.
View is current state only; it never includes history. The contract keeps three named product
questions open. Identity lookup, persistence, timing equalization, audit, export completeness
and Git transport enforcement remain host concerns.

Hosted versions, cursors, deltas, Grants, ingestion, transport, and lifecycle remain consumer
concerns. Import never fetches an unknown repository merely because a map-note names it. A repo URL
is an address, never authority. Sharing checks actual payload disclosure and repository usability
separately; machine-local bindings are not portable context. The full provisional shape,
normalization, bounded recursion rule, local projection boundary, safe degradation behavior, and
language-neutral vectors are in [`schema/maps.md`](schema/maps.md),
[`schema/map-projection.md`](schema/map-projection.md),
[`conformance/maps/manifest.json`](conformance/maps/manifest.json), and
[`conformance/map-projection/manifest.json`](conformance/map-projection/manifest.json).

---

## Identity

<a id="space-identity"></a>

### Repository root identity

A repository context MAY declare one `root_node_id` in its selected root `_agent/foundation.md` or `_agent/agreement.md`. It names that root across checkouts without exposing a private storage key, granting access, or assigning IDs to every Note. A nested Foundation starts another repository context; an Agreement carrying identity does the same. This is a loading boundary, not a Map or a requirement to create a nested Git repository. If both entrypoints at one boundary declare identity, they MUST agree.

One side mints per lifecycle. A local-first creator mints the current 96-bit form and a Keeper adopts it; a Keeper-first Repo retains the Keeper's existing ID and may declare it locally later. Clone retains identity; fork remints. Missing identity remains valid indefinitely. Declaration drift never silently rebinds hosted authority.

Legacy convergence is lazy and reviewable: trusted canonical-origin or local-registry evidence may identify an existing hosted Repo, but a tool only proposes adding that exact ID to the existing selected root entrypoint. It never creates an agent contract, writes, stages, commits, or rekeys merely because the field is absent. The complete grammar and evidence-state table are in [`schema/root-identity.md`](schema/root-identity.md).

### Commit identity and provenance

Git already has the slots; use them, don't invent a store. This section is the canonical contract for commit identity and trailers — skills and tooling conform to it rather than restating it.

- **Author = the person.** Commits are authored by the space's owner, `person:<username>`. True even for autonomous agent runs — the agent acts under the owner's account. One rule, no special cases.
- **Agent = a `Co-authored-by:` trailer**, on every commit an agent made or assisted:

  ```
  Co-authored-by: Claude Code <agent:claude-code@ideaspaces>
  ```

Provenance lives in **git**, not in a Note's frontmatter. The commit author and the `Co-authored-by` trailer *are* the portable record of who produced what — they travel with history. The same `agent:<id>` / `person:<id>` strings also name per-agent record folders, `_agent/<agent-id>/`.

A platform may *project* these trailers into a queryable provenance index, rebuildable from git — that projection is platform-specific and outside this spec.

Don't conflate provenance with **subject**. *Who produced* a Note rides in git (above); *what a Note is about* rides in its frontmatter — `about`, one typed `<type>:<id>` link or a list of them, the same field a Thread post carries; `attached_to` is its legacy single form, read as one `about` link when a Note carries no `about`. The type namespace is platform-defined (the same open-vocabulary rule as the underscore extension point). So `about: agent:x` is a Note *about* an agent, while a commit co-author is the agent that *wrote* it — different layers. A Note that declares no `about` is about itself, and the Map a Note carries is about what the Note is about ([`schema/map-about.md`](schema/map-about.md)). Subject travels in the file, provenance in history; internal platform handles live in neither. Field detail is in [`schema/frontmatter.schema.json`](schema/frontmatter.schema.json).

Attribution travels with the content in git history. Per-agent working records do not. Set the person's git identity when the space is created, not when it is published, so attribution is correct from the first commit. *Resolution* of these strings to accounts and profiles (login, identity providers) is a platform concern, outside this spec.

**Traceability — the Change layer.** Identity is the floor: who authored, who co-authored. The full record of *who did what, where, when, and why* — grouped by decision and queryable across repos — is the **Change** layer, carried in commit trailers:

- `Op:` — what kind of change
- `Conversation:` — why (the session that produced it)
- `Change-Id:` — which decision; the **same value across every commit in every repo** it touched. Format `chg_<slug>-<suffix>`, minted locally and offline.

The checkable form of all five trailers — keys, values, the `Change-Id` format, the not-a-superproject stance, and the MUST/SHOULD a tool stamps and reads — is [`schema/trailers.md`](schema/trailers.md).

Plus a diff-as-Note: the interpretation of a change, captured as a searchable Note linked back by `Change-Id`. Like the underscore namespace, Change is **opt-in and additive** — `Change-Id` is just a trailer; repos that don't use it ignore it, and bare git still works. With it, `git log --grep="Change-Id: …"` traces one decision across a codebase, a docs repo, and a private context repo at once — including private repos, which the `Change-Id` links to shared outputs without exposing their content.

---

## Local effects

The shape includes one language-neutral boundary for safely maintaining local Markdown and Git history. It defines two effects and one read-only concurrency fact:

- `write_markdown` atomically creates or updates one UTF-8 `.md` file, preserves extensible frontmatter by default (byte for byte when the patch names no key, and writing no block at all when there are no fields), and may stage exactly that path;
- `commit_paths` revalidates and commits one caller-supplied exact path set without consuming or changing unrelated worktree/index state;
- `path_revision` reports one path's opaque worktree/index/HEAD blob triple.

The caller supplies a canonical Git worktree root, portable repository-relative paths, expected per-path revisions, explicit commit identity and trailer values, and a stock-Git capability. Local effects do not authenticate, discover platform identity, inspect session caches or credentials, contact remotes, or mutate Git configuration.

Requests are preflighted as a whole. Paths are root-confined, `.git`-reserved, and checked component-by-component without following symlinks. Untracked ignored paths are local-only and refused; already-tracked paths remain shared and committable if a later ignore rule matches them. Writes preserve unknown frontmatter semantically unless replacement is explicit. Commits require exact expected revisions for every selected path and have no force or implicit `all` form.

Results are `ok`, `partial`, or `error`. A durable write or index effect followed by failure MUST be reported as `partial` with completed phases, current selected-path revisions, a stable code, and safe recovery guidance. Implementations never claim rollback over index state they cannot prove they own.

The full request/result grammar, failure vocabulary, phase semantics, and language-neutral conformance manifest are normative in [`schema/local-effects.md`](schema/local-effects.md) and [`conformance/local-effects/manifest.json`](conformance/local-effects/manifest.json). The package-root reference API remains mutation-free. TypeScript callers opt into the conformant reference implementation through `@ideaspaces/protocol/local-effects`, supplying explicit filesystem and Git capabilities.

## The four verbs

An agent works an ideaspace with four verbs, the same four a person would name: **`map`** (what is
where), **`look`** (read one thing at a depth), **`post`** (add to something that keeps time, or ask
for an act) and **`write`** (change what is on this machine, and add it to history when asked). Every
route spells them under one name, `ideaspaces`: `ideaspaces <verb>` in a terminal, server
`ideaspaces` with tool `<verb>` over MCP, `ideaspaces_<verb>` in a flat tool list. The address decides
local or remote; nothing else distinguishes the two sides. Old names are aliases of the verb they fold
under, in the CLI and the Claude Code plugin, until 1.0; a retired name answers one refusal that names
the verb call.

There is one `write` per route. It takes over the file write, the edit, the Note write and the
commit; it writes any file the conversation may write under the local-effect boundary; it refuses to
change an entry in a folder that keeps time and names the correcting `post`; and it adds to history
only when asked, never on its own. `post` adds its one immutable entry to history on its own, by
design.

Every verb answers with **`said`**, one sentence in the person's words, first, and then **`facts`**,
the Git facts under a closed set of named fields (`outcome`, `saved`, `history`, `shared`, `change`
in full, `post`, `item`, `reason_code`, `next`, …). `said` never carries a Git word, a Git command or a
hash. A refusal carries `reason_code` and `next`, the call that would work, which is one of the four
verbs and never a `git` command; `next` is `null` only when no call of the agent's would work.

`post`'s request kinds are `entry` (default), `start_thread`, `change_context`, `share`, `revoke`
(take back), `visibility` and `publish`; an unknown kind is refused. `change_context` is narrowly
one Thread's Agreement replacement plus its audit post, with exact text, an expected revision and
a stable change id. It is not arbitrary entry metadata: `entry` still refuses `agreement`, and
`write` remains local-only. The act and target MUST come from the person's own words, under the
same guard as other acts reaching people; the text is a draft. The host MUST apply it only on the
person's press confirming that draft. Validation is not authorization or confirmation and creates
no permission or implied consent. Ordinary local `write` to an Agreement keeps its existing rules;
it is not a fallback for a refused context-change request.

The kinds that reach other people carry three guards as requirements: who, what and the act itself come only from the person's own words in the
conversation; the sign-in never reaches the model, the closed fact set has no slot for
it, and a host checks every answer against the credentials it holds; only the person takes back, and
the person's own take back always works. The one push that carries the credential, for `publish`, is
bounded in the same place. `publish` creates the item private and says it went with its history; `share` never hands out
history. Where the verbs write history they follow [Identity](#identity): author = the person,
`Co-authored-by` = the agent, `Conversation:` names the session, no signatures, and a trailer is
attribution a service never decides by.

`map` from `ideaspaces`, from an org (`hostname:<host>`) or from a person (`person:<handle>`) is a
**list**: Personal, each org and Shared with you for the account; an org's Spaces; what a person
shared. A list is read under the person's own sign-in, only in a conversation with the person (never
by a listener or a launched child), and it is **not reach**: nothing a list returns ever enters what
the agent may name or touch, its items are fields only with names cut to one line and marked as
others', and handles pass by shape while emails and display names never do. A `look` at a service
address carries **`access`**, who can read the item, filled only when the person manages it.

Local and hosted Thread context share the existing discovery and disclosure rules, without
requiring a hosted filesystem: own-frame terms in full, reference terms at summary unless deepened,
siblings at summary, declared full loads resolved completely, and skills by name and description
until selected. A Thread context frame is the Agreement, current Map and facts supplied about the
Thread to a reader, not a prescribed presentation. Its facts MUST use that reader's live access:
unreadable parents/subthreads are neither named nor counted; unreadable Threads contribute no asks,
and people appear only as shown to that reader. Losing access to the Thread yields no frame,
exactly as for a missing Thread. A frame may have no Map on either side. Distinguish absence, a
clear with its clearing post, an incomplete read with its reason, and a real Map with its source.
A Map's name is data, never status; one named "none" cannot masquerade as absence. Retain
incomplete-read diagnostics; absence never creates reach or revives a cleared Map.
The contract and required host proofs are [Thread context](schema/threads.md#context-on-either-side).

The contract, the fixed field names, the fold of old names, and the table of words AX owns are
[`schema/verbs.md`](schema/verbs.md); the pure vectors are
[`conformance/verbs/manifest.json`](conformance/verbs/manifest.json). This section fixes how an act
is asked for and answered; what a service does with it is that service's contract, and what Git does
is [Local effects](#local-effects).

## Two Layers

The spec is the **base layer** — a fixed, readable shape an agent *perceives* and one safe local-effect boundary implementations can execute. The **skills layer** carries intent and judgment: the verbs to *work* a space — orient, understand, capture, reflect, share — standardized and platform-neutral like the spec. A skill decides what should happen and supplies reviewed inputs; the local-effect contract decides whether the write or commit mechanics conformed. Skills aren't polish: the agreement is *maintained, not declared* — a space that can be read but not maintained goes stale on contact. Skills are their own document — [SKILLS.md](SKILLS.md).

---

## Conformance

A tool or agent that claims to inhabit ideaspaces:

**MUST**
- Return bounded floor orientation when neither contract entrypoint resolves.
- Select Foundation or Agreement explicitly when both resolve; never merge them.
- Preserve Foundation composition while compatibility remains.
- Load selected Agreements and declared direct sibling files according to [`schema/agent-contract.md`](schema/agent-contract.md).
- Treat `.md` files outside extension containers as knowledge and exact `_agent/` as instruction.
- Treat every other `_`-prefixed directory as an opaque extension owned by its first underscore-prefixed segment; do not promote descendants into positions, surfaces, Notes, search, summaries, or ambient context.
- Quietly ignore any extension it does not understand (skip, never error or warn solely because its name is unknown).
- Never add an untracked path matched by Git's effective ignore rules; continue to treat already-tracked paths as shared history.
- Author `_agent/skills/` entry ids and frontmatter names in the portable Agent Skills form, with the two names identical.
- Accept an absent `root_node_id`; when either root entrypoint declares one, accept only the current or legacy form and reject conflict between the two.

**SHOULD**
- Surface a named-but-absent `_agent/` file as a drift signal rather than silently filling it.
- Author commits as the person and append a `Co-authored-by: <agent>` trailer when an agent drove the commit.
- Keep `_agent/`'s surface tight and disclose depth on demand; let `.md` files carry the weight of what is known.
- Treat `_agent/schema.md` as instance-shape guidance, and a schema mismatch as a drift signal — never a write rejection.
- Write per-agent records only under its own `_agent/<agent-id>/`.

Every conformant repository reader MUST pass every required coverage vector in [`conformance/extensions/manifest.json`](conformance/extensions/manifest.json), including explicit target kind, exact core naming, first-owner precedence, reserved Git state, invalid portable input, and quiet opacity for unknown extensions.

A tool claiming **Content-awareness conformance** additionally MUST pass every required coverage
vector in [`conformance/awareness/manifest.json`](conformance/awareness/manifest.json), including
single-source selection, explicit choice, floor orientation, declared full loading, unselected-source
absence, exact revisions, prompt placement, and Content-tail composition.

A tool that claims **local-effect conformance** additionally MUST pass every required coverage vector in [`conformance/local-effects/manifest.json`](conformance/local-effects/manifest.json), including per-path revision CAS, symlink refusal, semantic frontmatter preservation, exact commit membership, unselected-state preservation, explicit identity, and honest partial failure.

A tool that claims **root-identity conformance** additionally MUST pass every required coverage vector in [`conformance/root-identity/manifest.json`](conformance/root-identity/manifest.json), including optional absence, current and legacy forms, 96-bit minting, lazy legacy alignment, drift, ambiguity, and malformed evidence.

A tool that claims **time conformance** (a Thread reader or writer, or a reader of any folder that keeps time) additionally MUST pass every required coverage vector in [`conformance/time/manifest.json`](conformance/time/manifest.json), including the state rule and the `closed` exception, the legacy `snapshot` and `closure` kinds, the `reframe` name rule, `as_of`, `since` and `newest`, the `keeps_time` declaration with Notes outside the timeline, and every Thread vector run through the time operations on `_threads/` and on a declared folder alike.

A tool that claims provisional **Map parsing compatibility** additionally MUST pass every required coverage vector in [`conformance/maps/manifest.json`](conformance/maps/manifest.json), including optional absence, canonical HTTPS and loopback-development repo URLs, matching root identities, unpinned and mixed Space Maps, pinned moment validation (including rootless address-only moments), optional exact pins, ordered members, optional depths from the five-rung vocabulary, open external addresses, thread addresses with optional opaque revisions, a member `cursor` kept as written, observed disclosure versus annotations, root names and position addresses, root-index safety, retired `space`-field refusal, and graceful invalid-block handling. Parse-only readers parse the input of build vectors; construction implementations also build them and parse successful output back equal. This adds no base repository-conformance requirement.

A tool that claims **assets conformance** additionally MUST pass every required coverage vector in [`conformance/assets/manifest.json`](conformance/assets/manifest.json), including exact recognition, relative resolution from the containing Markdown file, explicit authored selection when root and nested folders coexist, root escape, and repository-validator skipping. The pure language-neutral operation and its boundary are normative in [`schema/assets.md`](schema/assets.md). A tool that reads identity images also passes [`conformance/assets/repository-image.json`](conformance/assets/repository-image.json).

A tool that claims **connector conformance** additionally MUST pass every required coverage vector in [`conformance/connector/manifest.json`](conformance/connector/manifest.json); reading connectors is optional, and a tool that doesn't is still conformant.

A tool that claims **verbs conformance** (a host that offers `map`, `look`, `post` and `write` on any route) additionally MUST pass every required coverage vector in [`conformance/verbs/manifest.json`](conformance/verbs/manifest.json), including the spelling per route, aliases and retired names, each verb's and each `post` kind's fields, an unknown request refused, `write` refusing an entry and a service address, the three guards on the acts that reach other people (not from the person, person only, and no slot for a credential), and the answer shape: `said` first and free of Git words, hashes and commands, the closed fact set, a full `change`, and a refusal's `reason_code` and `next` as a verb call. The pure operations and their boundary are normative in [`schema/verbs.md`](schema/verbs.md).

---

The philosophy behind the shape — why shared understanding, why agreements, why this compounds — is documented separately in the IdeaSpaces concept material. This document is only the shape.
