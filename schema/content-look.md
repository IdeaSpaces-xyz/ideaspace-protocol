# Content look

Content look is the portable, read-only local operation for deepening exactly one Markdown Note or directory, including standard `_threads/` and `_agent/` targets, at a requested Map rung. It combines the target's applicable reference frame with one target projection without accepting or changing caller authority.

This is a reader capability, not a repository-conformance requirement. It performs no network access, fetch, checkout movement, identity minting, write, or Git mutation.

## Request

A request carries:

- `position` — an absolute or caller-relative local Markdown file or Content directory;
- `depth` — one of `name`, `summary`, `surface`, `children`, or `full`; default `summary`;
- optional explicit `contractSource: foundation | agreement` for the target frame;
- optional `agreement: summary | full` for the reference frame's Agreements; default `summary`, with Content-focus semantics (`full` loads the nearest Agreement in full, ancestors stay summary);
- optional `frame: short | full` for the **rendering** only (see below); default `full`. It never changes the result's `reference`, the `target` or any revision;
- optional summary and direct-child display caps. For a directory `children` or `full` read, `limit` (alias of legacy `maxChildren`, default 50), `order: older|newer` (default older), and exclusive `since: <filename>` select a bounded page; pass the prior page's `nextCursor` as `since`. A filename not present in that directory/order is refused; it is not silently reset to page one. Working-tree mutation can invalidate a cursor; restart at page one when that happens. An authored commit pin keeps the page sequence stable.
- optional `postId: msg_…` selects one immutable post under the named Thread folder, under a folder whose own `_agent/agreement.md` declares `keeps_time: true` ([`time.md`](time.md)), or in the caller-supplied root's `_threads/`. Do not combine it with directory paging. A full id matches exactly; an eight-hex `msg_` shorthand matches only at a hyphen boundary. No match is `unresolved`; multiple matches are `ambiguous`, never guessed. An unrelated Content directory is `invalid_post_scope`. A repository-root id look scans direct `_threads/` post headers in that selected root, which can cost more than a named-Thread lookup; prefer a Thread folder when known. An unparseable post frontmatter has no id and is skipped during selection. An I/O failure reading any candidate directory or post aborts the lookup and propagates as a named read error: skipping an unreadable candidate could turn an ambiguous id into a false unique match. Such failure is never mislabeled `unresolved`.

The five depth values are the same vocabulary as Map member depth. Here depth requests a representation; on a stored Map member it remains only a disclosure ceiling.

## Target semantics

| Depth | Markdown Note / Thread post / Thread README / `_agent` file | Directory / repository / Thread folder / `_agent` directory |
|---|---|---|
| `name` | Layer-1 `name`, else filename/id | README Layer-1 `name`, else Agreement name, else directory name |
| `summary` | Layer-1 summary, else first meaningful body line | README summary, else Agreement summary, else `null` |
| `surface` | Markdown body | README body, or `null` when absent |
| `children` | ATX heading records | direct child handles (or direct post handles for Thread folders) with names and available summaries |
| `full` | equivalent to `surface` | surface plus direct children |

Higher target representations retain name and, except at `name`, summary. `children` and `surface` are sibling facets: a children request does not load the surface. A Note's `full` is its surface and does not add heading records.

Directory children preserve the Content tree's deterministic producer order and exclusion rules. `README.md` is the directory surface and is not also returned as a child. The default direct-child cap is 50, or a caller may supply a non-negative cap; omissions are reported through `omittedChildren`. For a Thread folder, children enumerate direct post Markdown files in deterministic code-unit filename order with parsed names and available summaries, not post bodies or a recursive timeline. For generic Content directories, directories precede Markdown files in code-unit order as in the Content tree. `newer` reverses that ordered sequence. The target `page` reports `total`, `shown`, `order`, and `nextCursor` (last shown child filename when more remain). `omittedChildren` counts only entries after this page. Warnings on a Thread folder concern posts in the displayed page, not hidden pages. `full` includes one selected README body and those direct child handles; it does not include child surfaces. The cap bounds disclosure of child handles, not the byte length of an individual Markdown body.

## Result

A successful result has `kind: content-look`, fixed `contractRole: reference`, and two parts:

- `reference` — the applicable Content-focus frame with its ambient tree removed. Agreement/Foundation selection, the reference Agreement representation (summary by default, nearest Agreement in full on request), full-load declarations, skills, exact revisions, diagnostics, and `placement: history` retain Content-focus semantics. Target terms are read, never composed as caller authority. The reference representation never changes the target or its revision.
- `target` — canonical local path, portable repository-relative or reference-root-relative `position`, target kind, requested depth, exact representation revision, name, requested representation fields, and `placement: history`.

For a Thread post that parses, the target carries `post: { id, kind, author? }` at every rung: its frontmatter `id`, its `kind` (`post` when unset) and `author` when it claims one. Each post handle a Thread folder lists at `children` and `full` carries the same `post`. A post that doesn't parse has no `post`; a filename is never turned into an id. `post` is part of the semantic target representation and its revision.

A folder that keeps time by declaration (`keeps_time: true` in its own `_agent/agreement.md`) is read like a Thread folder: its `children` and `full` list its direct Markdown files in code-unit filename order, an entry's handle carries `post`, and a file without an `id` is an ordinary Note whose handle carries no `post` and raises no warning. A Markdown target inside such a folder that declares an `id` carries `post` at every rung, as a Thread post does. A folder whose Agreement carries a non-boolean `keeps_time` does not keep time and is read as an ordinary directory.

A directory target at the repository root (`position` `.`) carries `image` from the `summary` rung upward when the root `README.md` declares one: `{ status: "ok", path, mediaType }` when every check in [`assets.md`](assets.md#identity-image) passes, else `{ status: "problem", code, declared?, message }`. It is absent when none is declared, at `name`, and on every other target. A problem never fails the look. `image` is part of the semantic target representation and its revision; the canonical renderer shows `  image: <path> (<mediaType>)` or `  image: not shown (<code>): <message>` after the summary line.

A Markdown target, and a directory whose `README.md` declares them, carries from the `summary` rung upward `about` (what it says it is about, the typed links as authored: its `about`, else its legacy single `attached_to`) and `map` (the valid Map it carries: `{ roots, members }` counts, and at `children` and `full` the parsed `block` itself). Both are absent when the target declares none: a Note that declares no `about` is about itself, and the Map it carries is about it ([`map-about.md`](map-about.md)). A malformed `about` or `map` is a warning naming the field (`invalid_about`, `invalid_attached_to`, `invalid_map`), never a failed look, and a warning the entry reader already raised for the same field is not raised twice. The look reports; it resolves nothing. A Thread folder's current Map and `about` are the Thread state's, not recomputed here. A caller may name the person's own side (`ownSide`, the authors that count); then an entry whose `author` is not among them carries a Map that is read as a list from others ([`map-about.md`](map-about.md)): `person:` members that are not handles, and address members without the shape of an address, are dropped and named (`person_not_a_handle`, `address_not_an_address`, under `map.members[i].address`), a revision is kept only in an object-id or `n_` shape, roots keep identity, pin, name and a well-formed link, names and summaries are one line, cut to 120 code points and marked `by_others: true`, and `map.by_others` is `true`. Without `ownSide`, every target is read as the person's own. `about` and `map` are part of the semantic target representation and its revision.

For a Thread post, the target MAY carry `warnings: [{ post, field, warning }]` for malformed optional frontmatter fields or an unreadable post. `post` is its portable position, `field` names the affected frontmatter field (or `frontmatter` for an unreadable post), and `warning` names the diagnostic. At `children` and `full` on a Thread folder the reader also reports warnings discovered while enumerating direct post handles, naming each post; other folder rungs do not scan posts. Warnings never remove readable siblings or mutate the authored source. These returned warnings are part of the semantic target representation and therefore its revision.

`target.member` is the rootless local projection `{ position, depth, disclosure }`. It uses Map member vocabulary but does not fabricate root ordinal `0`. A consumer may wrap it as a portable Map member only after independently proving a clean, pinned, identified root. Invalid, dirty, unborn, ignored, or local-only roots remain useful local projections and MUST NOT emit malformed portable Maps.

The target revision is SHA-256 over exactly the semantic target representation returned at that rung, excluding machine-local path, prompt placement, and the requested depth field. A page changes the returned child list, `page` metadata and `omittedChildren`, so it deliberately changes the representation revision. A Note's equivalent `surface` and `full` reads have the same revision.

## Selection and failures

Foundation/Agreement selection remains neutral. Two available entrypoints without an explicit choice return `contract_choice_required`; unavailable and invalid target frames preserve the Content-focus diagnostics. The unselected entrypoint contributes neither body nor summary.

Standard `_threads/` targets (Thread folder, Thread README, Thread post) and exact `_agent/` files and directories are valid targets at requested rungs. Reserved `.git` state, opaque extension payload from unknown extensions, non-Markdown files, and other non-Content targets return no Content look (`null`). Local filesystem errors propagate to the host so it can provide its own bounded error channel.

## Rendering

The canonical renderer emits the reference frame first and one `Look:` block second. For a directory page it shows `Children:`, then `showing <shown> of <total> (<order>)`, the bounded handles and, if present, `next cursor: <filename>`. One-post selection returns the post's ordinary look target and reference frame; `unresolved`, `ambiguous` and `invalid_post_scope` are diagnostic results with post id and reason, not empty successful reads. A Thread post target shows `  post: <id> · <kind>[ · <author>]` after its name, and a post handle in a children list shows ` [<id> · <kind>[ · <author>]]` after its position, before its label. A child's label is ` — <name> — <summary>`: the name the author gave it, then its summary, each only when there is one; a name that is only the file's or folder's own name (or a post's id, when it declared no name) is the position again and is left out, and a summary equal to the name is not repeated. A reader asking which names a folder holds finds them in the listing, not by opening each child. For a target with warnings, it emits a `Warnings:` block after the target name/summary and before Surface/Children, one line per warning as `  <post>: <field>: <warning>`. A target that declares them shows `  about: <link>[, <link>]` and `  map: <n> members, <m> roots` (`, by others` appended for a Map read from others) after the summary line, and at `children` and `full` a `Map:` block last, one line per member: the position address or address, the ceiling in parentheses when declared, and the curator's name and summary, else the observed ones (`  @<root>//<position> (summary) Decision — Why…`); an empty Map shows `  (none)`. It preserves exact target ordering, renders only requested target fields, and contains no caller contract or authority mutation. CLI, agent tools, and plugins use this renderer rather than reformatting the manifest independently.

### Frame

A reference frame can cost more than the answer it frames (a Space with fifteen skills printed 4 KB of frame around a name). The renderer therefore takes `frame: short | full`. `full`, the default, is the rendering above, unchanged. `short` renders:

1. one line naming the nearest terms: `Terms here (reference, not yours): <path> — read it in full before writing here.`, where `<path>` is the nearest Agreement relative to the frame's space root (the line ends after the path for a Foundation read, which has no such instruction). It is the one line of the frame a writer must not lose, and it is omitted when no terms apply;
2. when anything is left out, one line counting it: `Behind frame full: <n> more Agreement(s)` (`contract file(s)` for a Foundation read), `<m> skill(s)`, `and the Focus lines.`, each count only when above zero;
3. the `Look:` block exactly as in `full`, except that the `placement: history` line is not printed. Placement names where the text sits in a prompt; it says nothing about whether a file is in Git, and a reader took it to. The target still carries `placement: history`.

A host that returns the result as data too uses `shortContentLook(result)`: it keeps the nearest terms in `reference.contract`, empties `reference.skills`, leaves the target as it was, and returns the counts it left out as `{ contract, skills }`, which the host reports beside the result. The frame is a choice about printing: the Agreement is still read as reference. A short frame never prints Agreement text, so a host that asks for `agreement: full` asks for `frame: full` with it. A diagnostic result renders the same at either frame.
