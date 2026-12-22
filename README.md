# Ideaspace Protocol

[![CI](https://github.com/IdeaSpaces-xyz/ideaspace-protocol/actions/workflows/ci.yml/badge.svg)](https://github.com/IdeaSpaces-xyz/ideaspace-protocol/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@ideaspaces/protocol?label=npm)](https://www.npmjs.com/package/@ideaspaces/protocol)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Status: provisional](https://img.shields.io/badge/protocol-provisional-orange.svg)](#status)

> An agent is a folder. This is the shape of that folder.

A Repo is a folder of Markdown under git that holds two things: **your knowledge**, and **how to work with it**. Open an agent inside it and that's who you're talking to. The instructions live in the folder, not in the model or the tool that runs it, so any agent that knows the shape can work in any folder that has it, and the folder outlives both.

Instruction files such as `CLAUDE.md` and `AGENTS.md` proved that agents read guidance kept in the repo, and found the ceiling: one file, holding everything, followed worse the longer it grows. So the file grows up into a folder. `_agent/` sits beside the knowledge and holds how to work here in a few small files, and the agent picks up only the piece the task needs.

This repository is the standard: the spec, a machine-readable schema, a reference TypeScript library, and a conformance kit, kept together so they cannot drift apart. It follows that shape itself.

[How it works](https://ideaspaces.xyz/how-it-works) · [Use with Claude Code, Codex, or Cowork](https://github.com/IdeaSpaces-xyz/claude-code-plugin) · [Use with Pi](https://github.com/IdeaSpaces-xyz/pi-is-space) · [CLI](https://github.com/IdeaSpaces-xyz/cli) · [Read the spec](SPEC.md)

A **Space** is the shared place a person or a company works in: their own Space, or a Company Space. It holds its why, its Map and its own Notes, and points to Repos, Threads and Notes; the people and agents who work there are its members, and being in a Space never grants its content. A **Map** is a view: pointers into Repos, Notes, Threads and agents, with a depth and, for a moment, a pin. It holds no content and grants no access to what it points at; each content owner grants access separately, and a reader without access can ask for it through a knock (not yet offered from every reference view). A Space is a thin layer on top of repositories: locally and on a host it is the same folder, moved by push and pull. Syncing a Space moves its why, its Map and its own Notes; what its Map points to is read or fetched separately, under each thing's own access.

Hosting at [ideaspaces.xyz](https://ideaspaces.xyz) is optional: sharing and access control. Nothing above needs it.

## The shape

One rule about a directory. Anything not prefixed with an underscore is **content**: plain Markdown, for anyone. `_agent/` is **how to work here**. Any other underscore folder is an extension, and a tool that does not recognise it leaves it alone.

```
~/space/
├─ README.md            what this place is
├─ decisions.md         content — for anyone
├─ findings.md
│
├─ _agent/              how to work here
│  ├─ agreement.md      standing meaning and terms; loaded in full
│  ├─ purpose.md        summarized unless the Agreement declares it full
│  ├─ foundation.md     selectable five-file compatibility frame
│  └─ skills/           name + description until selected for use
│
└─ pricing/             a folder inside it
   ├─ model.md
   └─ _agent/           composes on the one above
      └─ guide.md       adds the rules for this folder
```

`_agent/` can appear at any depth. Agreement mode loads each applicable `agreement.md` in full and every other direct Markdown file at summary unless `context.full` names it. Foundation remains an explicitly selectable compatibility frame with its existing five-file composition. If both entrypoints exist, the protocol requires a choice rather than merging them. With neither, the folder still orients at the bounded floor.

## What a conformant tool does

1. **Arrive.** Select Foundation or Agreement, load the chosen frame from root to position, and read the bounded tree. Agreement loads in full; surrounding context starts at summary.
2. **Work.** Read one document, one section at a time, following the guide and the skills that apply here.
3. **Write back.** When understanding changes, write it down as Markdown, agreed with the person.
4. **Commit.** Git records who changed what and when. The person is the author; an agent that helped is a co-author.

Git is the history and the provenance. "What did we believe in March, and why did it change?" is `git log`.

## What's here

| Path | What |
|---|---|
| [`SPEC.md`](SPEC.md) | **Normative.** The shape, identity, and what a tool must and should do. |
| [`SKILLS.md`](SKILLS.md) | **Normative.** How an agent arrives, works, writes back, and syncs. |
| [`schema/`](schema/) | The language-neutral contract: frontmatter, paths, `_agent/`, `_assets/`, identity, local writes, and the provisional `map` block. |
| [`src/`](src/) | The reference TypeScript implementation. |
| [`conformance/`](conformance/) | A reference space, a validator, and vectors any implementation can run. |
| [`VERSION`](VERSION) | The spec version tools declare against. |

## The reference library

```bash
npm install @ideaspaces/protocol
```

One function reads a folder and renders what an agent should see on arrival. The same function serves the Claude Code plugin's session hook and Pi's session start.

```ts
import { assembleContentAwareness, renderContentAwareness } from "@ideaspaces/protocol";

const result = await assembleContentAwareness({ position: process.cwd() });
if (!result) throw new Error("Not a Content position");
if (result.status === "contract_choice_required") {
  // The protocol does not choose authority; your habitat must select a frame.
  throw new Error("Select foundation or agreement");
}

const text = renderContentAwareness(result);
const stableHead = renderContentAwareness(result, { placement: "head" });
const volatileTail = renderContentAwareness(result, { placement: "tail" });
```

The volatile register a harness keeps closest to action has one composition — local State, the
harness's own handles, the manifest tail, then the open Change line — so a CLI `status` and an agent
runtime render the same bytes for the same inputs:

```ts
import { assembleContentState, renderContentTail } from "@ideaspaces/protocol";

const state = await assembleContentState(repoRoot);
const tail = renderContentTail(result, { state, handles: [catalog], change: openChangeLine });
```

A separate focus read lets a harness show another position without adopting its agent context:

```ts
import { assembleContentFocus, renderContentFocus } from "@ideaspaces/protocol";

const focus = await assembleContentFocus({ position: "../another-space" });
if (focus?.status === "ok") console.log(renderContentFocus(focus));
// focus.contractRole === "reference" — read, never composed
```

Content look deepens one local Note or directory at the canonical Map rung while retaining that
reference-only boundary:

```ts
import { assembleContentLook, renderContentLook } from "@ideaspaces/protocol";

const looked = await assembleContentLook({
  position: "../another-space/decisions/choice.md",
  depth: "children",
  contractSource: "agreement",
});
if (looked?.status === "ok") console.log(renderContentLook(looked));
// looked.target.member has no root ordinal until a consumer proves a safe pinned root
```

The library also walks and projects the Content tree into Map members, renders thin working-set/catalog handles without exporting private state, reads one section of a document, classifies paths, resolves supporting files, evaluates a space's identity, and performs safe local writes through the explicit `local-effects` subpath with a git runner you supply. Each export is documented in [`src/`](src/) and proved by [`conformance/`](conformance/).

TypeScript is the reference implementation, not the requirement. Other languages conform to [`SPEC.md`](SPEC.md), [`schema/`](schema/), and the vectors.

## Conformance

A tool that claims to work in ideaspaces follows the **MUST** and **SHOULD** in [`SPEC.md`](SPEC.md#conformance), passes the base vectors, and declares the spec version it targets. Content awareness, `_assets/`, identity, local writes, the provisional `map` block, and local Map projection each have their own vectors, so conformance claims stay explicit.

## Status

**v0.21.0 candidate, provisional.** The volatile Content tail now has one composition — local State, harness handles, manifest tail, open Change line — so every local harness renders the same bytes for the same inputs. A Content look reads one local Note or directory at any canonical Map rung beneath a reference-only frame. Ambient awareness retains protocol-owned head/tail rendering, canonical full output, and fixed-history focus. The optional layers still move. Pin a version.

## Develop

```bash
npm ci
npm run build      # ESM → dist/
npm test           # vitest
npx tsc --noEmit
```

See [`_agent/guide.md`](_agent/guide.md) for how to work in this repo.

## License

[MIT](LICENSE).
