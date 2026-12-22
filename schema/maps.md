# Maps

> Portable contract for the optional `map` block on a knowledge Note. **Provisional, v0.15.0.**

A Map is an ordered navigation layer over addresses. It combines three proven ideas without becoming
another repository model: exact pins from manifests and lockfiles, curated link maps, and links that
may resolve only after a reader gains access. It rides ordinary Markdown frontmatter, uses the
protocol's existing position and address grammar, and may carry observed names and summaries.
It does not embed member bodies or export a platform identity registry.

The two dimensions that distinguish it from a link list are auditable. A representation rung is a
ceiling a reader can compare with what it actually disclosed; a pin is a resolved Git commit object
id a reader can inspect with bare Git. Mutable intent and exact resolution remain separate, as they
do in manifests and lockfiles. Pins are data, never a workflow that operates another checkout.

The same member language serves a curated map-note, a projected view, and a preserved selection.
A query operation acts against a Map and may return another Map; search terms, filters, requested
detail, and target resolution remain outside the block. A question may accompany a preserved Map,
but Grants, hosted versions, deltas, ingestion, persistence, and transport remain outside this
contract. A member may say how far its author read a folder that keeps time
([`cursor`](#how-far-a-member-was-read)); the selection it makes is [`time.md`](time.md)'s. A
projected view need not be stored to be useful.

## Frontmatter shape

A map-note is an ordinary Note with an optional `map` block. The Markdown body is its legend: why
these members belong together, what is where, and what proved unhelpful.

Thread posts, and the entries of any folder that keeps time, use this same block. A snapshot is an
entry that carries a Map, of any kind; the kind `snapshot` is legacy, and readers retain older
snapshots without a Map and warn, naming the post ([`time.md`](time.md#entries-set-state)). Every
kind counts when selecting the [current Thread Map](threads.md#the-current-thread-map). An empty
valid Map counts too. This changes no kind or tag vocabulary; search filters remain outside the
Map block.

```yaml
---
name: EU regulatory landscape — what I found
summary: The useful paths and external references from this inquiry.
map:
  roots:
    - repo: https://ideaspaces.xyz/repos/n_0123456789abcdef01234567
      root_node_id: n_0123456789abcdef01234567
      sha: 4f2a91c70d0a8d87c6c2a99649bdfdd5cbe9d732
  members:
    - root: 0
      position: startups/health-tech
      depth: surface
    - root: 0
      position: startups/health-tech/regulatory-landscape.md
      depth: full
    - address: https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:32024R1689
      name: EU Artificial Intelligence Act
      summary: Primary legal text outside the pinned repositories.
      depth: summary
---

# Legend

Start with the regulatory-landscape Note. The broader folder explains the market context.
```

The block is additive. A Map-unaware reader ignores it and reads the legend. A malformed block makes
the Map projection unavailable and SHOULD be surfaced as drift; it does not make the Note invalid or
unreadable. Unknown fields are preserved and ignored by readers that do not understand them.

A curated Map that establishes a Space MAY designate a default Core Thread, the Space's main Thread,
via optional frontmatter attribute `core_thread`:

```yaml
---
name: Desktop v3
summary: Desktop v3 space map.
core_thread: _threads/2026-10-15-desktop-spine
map:
  roots: []
  members: []
---
```

A remote Space is a hosted repository whose Map names its main Thread, and that Thread may be hosted
too. Then the value is the hosted Thread's address:

```yaml
core_thread: thread:x_0123456789abcdef01234567
```

`core_thread` is the **only** frontmatter spelling for this optional designation; a field named
`coreThread` does not designate a Core. The value takes one of two forms.

**A hosted Thread's address** is exactly `thread:` followed by a [hosted Thread
id](threads.md#hosted-thread-ids): `x_`, then one or more of `A-Z a-z 0-9 _ -`, opaque in length.
Nothing may follow the id, and the type is lowercase. Other address types (`repo:`, `https:` and
the rest) don't designate a Core. The address contains no `/`, and a path has at least two
segments, so the two forms never overlap. Finding, reading and admitting a reader to the hosted Thread
are the host's. The address grants nothing: sharing a Space shares awareness, not access, and
pointers never grant access ([access vocabulary](#access-vocabulary)). A reader that accepts only
the path form reads a hosted address as invalid optional metadata and ignores it (below); the Note
and its Map stay readable.

**A hosted address is one end of the designation, and the Thread must point back.** A `core_thread`
value is written by whoever can edit the Map. A host or client takes a hosted Thread as the Space's
main Thread only when that Thread also names this Space as its home; otherwise the value is a claim,
and nothing is shown, read or shared on it as the Space's main Thread. How a hosted Thread names its
home is the host's record: no field in this protocol carries it, and a Thread's `about` is not it,
since anyone who may post in the Thread sets `about`. A path needs no back-pointer: it names a
Thread in the same repository as the Map, under the same edit rights.

**A path** is a nonempty, portable relative **directory** path
using `/` separators, ending in exactly `_threads/<thread-name>` (the final name does not start with
`.`). It follows the existing canonical repository-path grammar: no leading `/`, `//`, trailing `/`,
backslash, NUL, `.` or `..` segments, or `.git` segment; drive-prefixed paths such as `C:/...` and
absolute file/UNC paths are not relative. No parent traversal or cross-root addressing is implied.

A path resolves against a base. For a Map **inside Git**, the base is its own checkout root, even
when the Map is nested under a folder such as `maps/` or the checkout is a worktree. For a Map **outside Git**, the base is the Map
note's containing folder; e.g. `project.space/_threads/2026-10-28-project-core` for a standalone
`project.map.md`. A root-level `home.map.md` may use `_threads/2026-09-30-spine` unchanged. A
Space-aware consumer resolves against that base, requires the resolved real path to remain *inside*
that same base (including across symlinks), and reports a missing, unreadable or non-Thread target
honestly; a directory alone is not a Thread. This protocol defines the shape, **not** filesystem,
Git or platform access authority: the Map is never permission to read arbitrary local material.
Invalid optional `core_thread` metadata does not invalidate the surrounding Note or its generic Map
projection. A generic Map reader treats this field as optional metadata; it does not resolve it.

`roots` and `members` are ordered arrays. Either may be absent and is then empty. Member order is
curated meaning and MUST be preserved.

## What a Map is about

A Map is about what its carrier is about: the Note or entry whose frontmatter holds the block. A Note
is about its `about` links when it declares them and about itself when it declares none, so a Note's
own `map` block is a Map about that Note, and a Note with `about: file:@<root>//data.txt` and a
`map` block is a Map beside a file that cannot carry one. The field, the two forms (carried and
beside), how a reader finds a Map from the thing it is about, and how an invitation carries one are
in [`map-about.md`](map-about.md), with vectors in [`../conformance/maps/about.json`](../conformance/maps/about.json).

## Roots and optional pins

Each root carries:

- `repo` and `root_node_id`, each optional but at least one present;
- optional `sha`, when present a full resolved commit object id, never a ref, branch, or tag.

`repo` is the ordinary absolute URL for the repository:

```text
https://ideaspaces.xyz/repos/n_0123456789abcdef01234567
```

Its path is exactly `/repos/{root_node_id}`. The host is lowercase and an explicit scheme-default
port (`443` for HTTPS or `80` for HTTP) is omitted. The URL has no credentials, query, fragment,
encoded or dot segments, or trailing slash. HTTPS is required except for local development: HTTP is
valid only when the host is exactly `localhost`, `127.0.0.1`, or `[::1]`, with an optional non-default
port. A platform also
requires the URL origin to equal its configured web origin; that deployment-specific trust check is
outside this pure shape.

`root_node_id` follows [`root-identity.md`](root-identity.md). It survives moves and addresses local
or unpublished roots once a reader already knows them. A valid `repo` already carries this identity;
a parser supplies `root_node_id` from the path when it is absent. When both are present they MUST
match. A mismatch invalidates the Map projection rather than guessing a binding.

A repo URL is an address, never authority or a fetch instruction. Import is resolution, not discovery.
A reader resolves only roots already trusted in its local checkout or registry. A map-note alone never
authorizes cloning, fetching, contacting, or trusting an unknown origin.

A root MAY carry `name`: a short token (`[A-Za-z0-9][A-Za-z0-9._-]{0,63}`) that is not itself a
root identity form, unique among the Map's roots. Names compare exactly: `Research` and `research`
are different names. Uniqueness is enforced by the parser (`duplicate_root_name`) and the vectors;
JSON Schema cannot express it. It is what the root answers to in this Map's
[position addresses](#position-addresses). A name means something only alongside the Map that
declares it; there is no global name for a repository.

This is an intentional in-place relaxation of the provisional `ideaspaces-maps/v3` shape, released with a new protocol package version: old validators requiring `sha`/`depth` cannot read shallow Maps until updated. A shallow Space Map MAY omit pins and member depths: an unpinned root is a pointer to its latest committed HEAD, with the requested reading depth selected progressively by the reader. A mixed Map (pinned and unpinned roots) remains a live Space Map rather than a pinned moment. Thread-post and conversation consumers attaching a Map as an authored moment MUST require every root to have a pin and every position member to have a depth. This requirement is contextual: generic Map parsing accepts both, while the attaching consumer checks `isPinnedMomentMap` (or the equivalent `moment` conformance cases) and refuses an unpinned moment. An empty Map or one containing only open addresses satisfies the moment check vacuously: no root or positioned content claims a Git revision. Pins make one coherent moment per root when present. A member never carries its own SHA. Readers preserve the
full object id and do not operate the checkout to match it. Bare Git is sufficient to inspect a
position when the pinned object exists locally:

```text
git show <sha>:<position>
git diff <sha>..HEAD -- <position>
```

Shallow clones and rewritten history may make a valid pin unavailable; report that state rather than
substituting another commit.

## Members

There are two address forms and no member taxonomy.

### Repository positions

A position member carries:

- `root`: zero-based index into `roots`;
- `position`: canonical repository-relative path, or `.` for the root;
- optional `depth`: when present one of `name`, `summary`, `surface`, `children`, `full`.

The depth vocabulary maps 1:1 to the stored `representation` names used by a hosted register and to
the progressive-disclosure ladder in [`content-awareness.md`](content-awareness.md). It is a ceiling,
not authority: access is evaluated independently, members may dangle, and a reader discloses no more
than both access and the declared depth permit. Without a declared depth, the reader chooses a rung independently; absence is not a `full` ceiling encoded by the Map.

A Note, folder, and repository use the same form. A map-of-maps needs no special case because a
map-note is itself a position. Exact `_agent/` context is permitted as a position member at the
repository root or beneath a branch (including a Thread's `_agent/`), whether it names a directory
or Markdown file. It uses the same five depth ceilings and the root's authored pin; membership
selects a view, not permission to read. The standard `_threads/` extension is permitted
(`_threads/<thread>/README.md` or `_threads/<thread>/<post>.md`) per [`threads.md`](threads.md).
An address (or an explicitly selected member) at `_threads/<thread>/msg_…` MAY use the terminal
`msg_` segment as a read-time post-id selector instead of an authored filename. A full id or a
unique eight-hex shorthand resolves only inside that Thread at the Map root's selected commit;
missing/duplicate matches report `unresolved`/`ambiguous`, with no HEAD or first-match fallback.
The selector does not create a file and grants no read authority.
`_assets/`, case lookalikes, arbitrary underscore extensions, `.git`, absolute paths and traversal
remain invalid position members. Open position addresses may still name other extensions; they
are not automatically valid members.

When a Map points to a `_threads/` folder that lives on an independent `threads` worktree branch in a
code repository, the Map carries a second pinned root entry for that branch's commit SHA. A conformant
resolver resolves the root-relative position against that commit tree by checking the path as authored
first, and then stripping the leading `_threads/` segment if the branch tree was rooted at `_threads/`.

### Open addresses

A member outside a known repository carries `address` using the same open `<type>:<id>` grammar as
a Note's `about` (and its legacy single form, `attached_to`). That overlap is grammar only: `about`
declares what a Note, and so the Map it carries, is about ([`map-about.md`](map-about.md)); Map
membership declares what a curator included. Listing X as a member does not make a Map about X. URLs naturally use their scheme (`https:...`) and need
no provider registry or member type.

Standard open address types include:
- `thread:x_<id>`: A collaboration Thread or exchange container (e.g. `thread:x_0123456789abcdef01234567`). The id is opaque in length; see [hosted Thread ids](threads.md#hosted-thread-ids).
- `hostname:<domain>`: An organization or network domain (e.g. `hostname:example.org`).
- `repo:n_<24hex>`: A repository reference outside the Map's pinned `roots`.
- `https://...`: An external web resource.

An address member may carry `name`, `summary`, and `depth`. Its depth, when present, is only `name` or
`summary`; an external address has no portable Git pin and promises no deeper representation in the Map.
Resolution, fetching, rendering, and provider behavior belong to the harness.

An address member MAY carry an optional opaque `revision` string (e.g. `n_<24hex>` matching the latest
posted Note in a Thread).

#### Revision semantics

The `revision` field is strictly an **opaque equality revision**, never a Git commit pin or SHA:

- **Equality only:** A reader can compare `stored_revision !== live_revision` to answer *"Has this changed?"* without downloading transcripts or making unauthenticated requests.
- **No cryptographic proof:** The revision proves only that a post event was recorded under that identifier (derived from actor identity and send nonce, not markdown content bytes); it provides no Merkle proof or hash over message body bytes.
- **No inherent ordering:** Revision identifiers cannot be sorted locally to determine precedence or turn order. Sequence and causality remain dependent on host event timestamps or ordinals.
- **No implied authority:** Exposing or observing a `revision` signals activity without granting access to read thread transcripts or attachments. Access is evaluated independently.
- **Activity without transcript leakage:** When a reader lacks access to open or read the underlying thread content, observing its `name`, `summary`, and `revision` at the summary depth ceiling lets consumers check in on activity without leaking private message bodies, author identity, or reply counts.

#### Consumer rungs

Consumers navigate address members across four progressive rungs without requiring a full MapVersion per reply:

1. **Has it changed?** Compare the opaque `revision` against a previously observed revision.
2. **Summary:** Read curator `name` / `summary` or observed `disclosure` at the summary ceiling.
3. **Open:** Retrieve full transcript, posts, or external state out-of-band using separate, independent authorization.
4. **Expand a member:** Follow nested Map coordinates or member references when supplied.

### How far a member was read

Either form of member MAY carry `cursor`: the full `id` of the newest entry its author had read in
the folder the member names, when that folder keeps time ([`time.md`](time.md)). A Thread is such a
folder: a position member naming `_threads/<thread>` or its `README.md`, or an address `thread:x_…`.

A reader reads it as the cursor `{ "id": <cursor> }` over that folder's entries, with time.md's
selections: `since` for what came after, `as_of` for what the author saw. Nothing else is read from it.

- A cursor that is not a nonempty string reads `invalid`. One that names no supplied entry reads
  `unresolved`, and one that two entries carry reads `ambiguous`, as in time.md. The id is matched
  whole: an eight-hex shorthand is not a cursor. A member that names nothing which keeps time (one
  entry, a Note, a URL) supplies no entries, so its cursor reads `unresolved`. In every case the
  member and the Map stay valid and the field is kept: Map parsing does not check it.
- Entries are never edited, so the entry a cursor names is the same at the root's pin and after it.
  `as_of` may read at the pin. `since` reads past it, as `git diff <sha>..HEAD -- <position>` does.
- A cursor is not a `revision`. Both may be on one address member: `revision` answers *has it
  changed*, the cursor *what came after*. Neither orders the other.
- An entry that carries a Map can't have read itself, so its cursor names an earlier entry, and
  `since` starts with that carrier.
- A cursor grants no access and watches nothing. It is read when the Map is read.

`readMemberCursor` (reference library) gives a member's cursor as `{ "id": … }`, `absent`, or
`invalid`; the caller passes it to `selectEntries` with the folder's entries. Vectors are in
[`../conformance/maps/cursor.json`](../conformance/maps/cursor.json) (`ideaspaces-map-cursor/v1`),
pointed at from the Maps manifest as `cursor_vectors`. A Map read from others keeps a cursor only in
one shape ([`map-about.md`](map-about.md)).

The portable round trip is exact over repository positions. External addresses are preserved in a
map-note, but a hosted store that cannot ingest them MUST either preserve them as address-only or
explicitly decline the import; it MUST NOT silently drop them.

## Position addresses

A position address names one root and one position in it as a single string. It is how a reader
holding a Map points at a member without a filesystem path:

| Form | Names the root by | Valid |
|---|---|---|
| `@n_0123456789abcdef01234567//findings/x.md` | identity (`root_node_id`) | anywhere — the canonical form |
| `@research//findings/x.md` | its name in one Map | only alongside that Map |
| `//_agent/agreement.md` | the reader's own root | only where the reader knows its identity |

Everything after `//` is a canonical repository-relative path, validated like
[`repository-path.md`](repository-path.md): no leading or trailing slash, no `.` or `..` segment, no
backslash or NUL, nothing inside `.git`. An empty position is the root itself, so `@research//`
addresses position `.`. Unlike a position member, an address may point inside extensions other
than `_threads/`: it names bytes, and whether the reader may disclose them is decided separately. A
reference that parses as a root identity is always an identity, which is why a name may never take
that form.

Resolution against a Map is pure and reads nothing:

- An identity matches the root whose `root_node_id` (or `repo` identity) equals it exactly. A legacy
  12-hex identity and a current 24-hex one are different identities, as everywhere else.
- A name matches the root that declares it. A root that declares no `name` answers to a default the
  reader supplies — its hosted slug or its Agreement's name, as the reader knows them — and a
  declared name wins over a default one.
- `//` matches the root carrying the reader's own identity.

A root absent from the Map, an unknown name, a reference matching more than one root (the same
identity pinned twice, or two roots answering to one default name), and `//` without a known reader
identity are typed results, never a path guess. Anything stored for later carries the identity
form or the Map it was read with.

The unresolved codes are `root_not_in_map`, `unknown_name`, `ambiguous_root`, `ambiguous_name`, and
`self_unknown`; invalid addresses are `invalid_address_form`, `invalid_root_reference`, and
`invalid_position`. Operation results in the vectors use camelCase fields (`rootNodeId`,
`rootIndex`), as the existing repo-URL and root-identity results do; stored Map data keeps its
snake_case fields (`root_node_id`). In a resolution vector's `context.defaultNames`, `null` marks a
root the reader knows no name for.
`parseMapPositionAddress`, `formatMapPositionAddress`, and `resolveMapPositionAddress` are the
reference functions; valid addresses round-trip through parse and format. Reading the bytes — at the
pin or at a checkout's HEAD, locally or remotely — is the harness's.

## Observed disclosure and curator annotations

Either member form MAY carry `disclosure`, an object with optional string `name` and `summary`.
These fields record target information observed by the producing reader. They do not identify a
resolver, prove freshness, grant access, or certify that the observation is accurate. Unknown
fields are preserved but have no base meaning or implied operations.

Top-level member `name` and `summary` remain curator-authored annotations. Readers MUST NOT replace
these with retrieved fields, or treat them as verified target information. A legacy member without
`disclosure` has no declared observation; readers MUST NOT synthesize one from its annotations.

```yaml
roots:
  - repo: https://ideaspaces.example/repos/n_0123456789abcdef01234567
    root_node_id: n_0123456789abcdef01234567
    sha: 1111111111111111111111111111111111111111
members:
  - root: 0
    position: decision.md
    depth: surface
    summary: Why I selected this Note.
    disclosure:
      name: Decision
      summary: The Note's observed summary.
  - address: hostname:example.org
    depth: summary
    name: Relevant organization
    disclosure:
      name: Example
      summary: The observed entity profile.
```

`depth` remains a **ceiling**, not a request and not an assertion that all permitted detail is
present. The first member above permits a surface read but supplies only name/summary. When
`depth` is `name`, observed `disclosure.summary` MUST be absent, even if empty. External addresses
with no declared depth may carry name/summary but promise nothing beyond summary. Curator
annotations are explicit authored disclosure, not permission to fetch more target content.

An entity address needs no Git root; an entity-only Map may have `roots: []`. The protocol does not
require a known type registry to display supplied information. An unknown address type remains
opaque, and neither its type nor its appearance in the Map implies membership or permission
to message, invoke, or read the target.

Preserving a Map preserves the ordered references, annotations, and supplied observations. It does
not freeze live entities. A later authorized read can return a new observation without rewriting
the preserved view. Git-backed observations that claim an exact pin must describe that pin, not
uncommitted working-tree content; verifying this is the producing harness's responsibility.

## Access vocabulary

The canonical words, levels, implications and migration table are in
[access.md](access.md). The historical Maps entrypoint re-exports the same declarations;
it does not own another vocabulary.

A Map's depth ceiling is a representation limit, not an access grant. `view` on each
referenced target includes its content and history. `view` on the Space's Map alone gives
no access to that target. Editing a Space's Map adds items; Allow sharing adds people to
the Map, passing only rights already held. Neither changes content access. Which named
levels a Space offers is Open; the individual acts can be expressed without deciding that.

## Building a view

`buildMap(input)` is the reference constructor over already-selected roots and members. Its input
has the same shape as the block, with either array optionally absent. It normalizes roots, preserves
order and unknown fields, and returns `{status: "valid", map}` or `{status: "invalid", issues}`.
Unlike optional `parseMap(undefined)`, building absent/non-object input is an error. Construction is
pure, never mutates its input, and never returns a partial Map. It does not persist or freeze the
result; callers own its lifecycle. For valid output, `parseMap(result.map)` MUST equal `result`.

The builder neither invents a universal local root nor discovers targets from a tree. Private
checkout bindings and working-tree diagnostics belong in harness state, outside the portable
selection. Existing optional `root_node_id` remains supported for local or unpublished repositories.
A hosted repository uses its canonical `repo` URL, which carries the same identity in its path.

**Parsing/building is not safe export.** Unknown fields are preserved, including unrecognized
machine-local data. A sender MUST review the actual selected payload, exclude private bindings and
credentials, verify the intended repository and exact selected content, and apply disclosure/access
rules independently. It MUST NOT infer availability or authority from parser success, a matching
object id, or a configured origin. Missing repository content, dirty selected bytes, or unavailable
pins must not cause silent upload, repinning, or publication. These are consumer checks; the
protocol library does no filesystem or network I/O for Maps.

## Projecting local handles

A tree, working set, or repository catalog may use the same member language before it becomes a
portable Map. The pure [Map projection](map-projection.md) operation converts already-read Content
tree entries and root handles into ordered members with observed disclosure. Local presentation
facts stay beside the member: prompt placement, file kind, counts, omitted entries, checkout path,
sync state, and harness roles do not enter the Map.

A local root ordinal may resolve through a private checkout binding. It is portable only when the
producer supplies a stable root identity and exact pin and the complete block passes `buildMap`.
Dirty, unborn, unidentified, unavailable, or unresolved handles may still render locally, but a
producer MUST omit the portable `map` block rather than emit invalid roots or private paths. An
online-only handle may use an existing address; projection never invents or fetches one.

## Bounded walking

`depth` is representation, not recursion. Recursive walking follows a member that is itself a
map-note. A portable bounded reader accepts a probe depth from 1 through 4, defaults to 1 for ambient
orientation, and never interprets `full` as unbounded recursion. When more nested Map levels exist,
it reports the number omitted rather than silently cutting the walk. A harness may offer a larger
explicit diagnostic walk, but that is outside the bounded portable operation. The reference
library's `assembleContentTree({ depth: "full" })` is such a diagnostic for one local repository
content tree; it does not recurse through map-notes and never changes the meaning of member
`depth: full`.

Cycles are prevented by a walk's visited `(root pin, position)` set. Repeating an already-visited
map-note reports a reference to the earlier coordinate instead of expanding it again.

## Compatibility and graduation

The `map` block is provisional and adds no base repository-conformance requirement. An implementation
claiming provisional Map parsing compatibility executes every required coverage tag in
[`../conformance/maps/manifest.json`](../conformance/maps/manifest.json), parsing the input of both
`parse` and `build` vectors. A Map construction implementation additionally executes `build` vectors
through its constructor and parses successful output back equal. Those vectors cover optional
absence, canonical HTTPS and loopback-development repo URLs, matching root identities, exact pins,
ordered positions and external addresses, the five ceilings, observed disclosure versus annotations,
unknown types/fields, retired `space`-field refusal, and graceful invalid-block handling. Since
`ideaspaces-maps/v3` they also cover root names and position addresses: parsing, the parse/format
round-trip, and resolution against a Map. The `core_thread_reference` cases check the designation's
shape, and the `core_thread_hosted` cases its hosted form: a format keeps its name when a case or a
required coverage tag is added ([`../conformance/README.md`](../conformance/README.md)), and no
earlier case changes its answer. An implementation that passed the earlier cases fails the new
hosted ones until it accepts the address. The cases check the value's shape only; whether a hosted
Thread points back is the host's record, read where the Thread lives, and has no vector here. They validate representation, not live availability or
permission.

Breaking changes remain allowed before 1.0. This page graduates toward normative only after two
independent harnesses converge and the round trip passes: hosted Map export → map-note → independent
walk → hosted import → equivalent ordered Map over Git positions.
