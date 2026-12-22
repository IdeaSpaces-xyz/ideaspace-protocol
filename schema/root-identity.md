# Root identity

> Language-neutral contract for a repository root's optional portable identity. **Provisional, v0.9.0.**

## Declaration

A contract-bearing repository context MAY declare `root_node_id` in the YAML frontmatter of its selected root
entrypoint, `_agent/foundation.md` or `_agent/agreement.md`:

```yaml
---
name: Example Repo
summary: Example knowledge.
root_node_id: n_0123456789abcdef01234567
---
```

The field belongs only to a root contract entrypoint. It is not knowledge-Note frontmatter, a
per-Note identity, a storage primary key, or proof of access. A nested Foundation starts another
repository context. Under Agreement loading, the nearest Agreement carrying identity starts another
context while an Agreement without identity refines the current one. These are loading boundaries,
not Maps or new Git repositories. A Map points at content; this field identifies a root that it
may point at. If both entrypoints at one boundary declare identity, they MUST agree.

The field is optional. Its absence is valid for legacy repositories, imported plain Markdown, and
contract-free folders. A reader MUST NOT fail conformance, create a contract entrypoint, or require a
migration merely because identity is absent.

## Agreement reference declaration

Beside `root_node_id`, a root `_agent/agreement.md` entrypoint MAY declare an `agreement` reference
stating the convention or kind of repository context it adopts:

```yaml
---
name: Example Agent
summary: Example agent point of view.
root_node_id: n_0123456789abcdef01234567
agreement: agent:repo:n_0935a5df1f883eeb60bcdfbb
---
```

Like `root_node_id`, `agreement` belongs only to a root contract entrypoint, never to knowledge-Note
frontmatter. It is an open reference (`<kind>:repo:<root_node_id>` or `repo:<root_node_id>`), not
access, authority, or a network fetch. Readers surface the reference verbatim on awareness
manifests, and listeners choose which conventions to recognize. Standard examples include
`convention:repo:n_3226f849f85239cb3b996ae0` (convention), `agent:repo:n_0935a5df1f883eeb60bcdfbb`
(agent kind), and `knowledge:repo:n_f1511280efecd7fcff155152` (knowledge kind). The connector kind
(`connector:repo:<id>`, Proposed, [`connector.md`](connector.md)) has no standard identity until its
kind repository is formed.

## Forms

Readers accept exactly:

| Form | Grammar | Meaning |
|---|---|---|
| current | `^n_[0-9a-f]{24}$` | 96 random bits, the only form new writers mint |
| legacy | `^n_[0-9a-f]{12}$` | existing 48-bit hosted identity, preserved on read |

Writers MUST mint only the current form. They MUST NOT normalize, expand, or silently replace a valid
legacy value. IDs are opaque and case-sensitive.

Current generation takes exactly 12 cryptographically random bytes, renders each byte as two
lowercase hexadecimal digits, and prefixes the result with `n_`. A deterministic implementation MAY
accept the 12 bytes as an injected input; a convenience minting function MUST obtain those bytes from
a cryptographically secure random source.

## One minter per lifecycle

- **Local first:** a protocol-aware local creator mints before publication; the Keeper atomically
  adopts that exact ID.
- **Hosted first:** the Keeper mints when it creates the hosted Repo; a local checkout later preserves
  and may declare that same ID.
- **Clone:** retains the identity.
- **Fork:** mints a new current ID and rewrites only the fork's root foundation declaration.
- **Registered drift:** editing the declaration never rebinds hosted authority. Collision, drift, or
  incompatible binding fails explicitly or requires a separate rekey operation.

No lifecycle permits both sides to mint independently and then choose a winner.

## Selectable-entrypoint conflict

Foundation and Agreement are two candidate declarations for one repository root identity, not two evidence
sources for the pure evaluator below. Before evaluating trusted declaration/origin/registry evidence,
a selectable awareness reader compares valid identities declared by both entrypoints at the same
boundary. Different values return `contract_invalid` with runtime issue
`root_node_id_conflict`; repository validation reports `root-node-id-conflict`. No frame choice may
turn that conflict into a selected identity. The language-neutral case lives in
[`../conformance/awareness/manifest.json`](../conformance/awareness/manifest.json); the pure evaluator
continues to receive at most one already-selected `declaration`.

## Pure evidence evaluation

The protocol does not discover remotes, contact a Keeper, read credentials, or decide which host is
trusted. A caller MAY supply IDs it has already extracted from these sources:

1. `declaration` — the selected root entrypoint frontmatter;
2. `canonical_origin` — a canonical Keeper origin whose locator carries the root ID;
3. `local_registry` — the caller's local binding for that checkout.

An evaluator validates each supplied value and returns one state:

| State | Condition | Safe selected identity |
|---|---|---|
| `absent` | no evidence | none |
| `local_only` | declaration only | declaration |
| `legacy_unstamped` | one established origin/registry ID, no declaration | established ID |
| `aligned` | declaration and all established evidence agree | agreed ID |
| `drift` | declaration disagrees with one established ID | none |
| `ambiguous` | canonical origin and local registry disagree | none |
| `invalid` | any supplied value is malformed | none |

Evidence order in a result is declaration, canonical origin, local registry. `drift`, `ambiguous`, and
`invalid` MUST NOT return a selected identity: callers must not turn conflict into implicit rebinding.
A valid legacy ID participates exactly like a current ID and retains its original form.

## Lazy legacy convergence

Missing identity does not interrupt ordinary reads or Git operations. When a legacy checkout has one
trusted established ID and no declaration, a tool MAY report `legacy_unstamped` and propose adding
that exact ID to the existing selected root entrypoint. The proposal is one reviewable file change.
A tool MUST NOT silently write, stage, commit, create an agent contract solely for identity, mint a
replacement, or request that Keeper rebind the hosted Repo.

The exact proposal surface is a harness decision. A status read may report the state but remains
read-only. Absence remains supported until a person accepts and captures the declaration.

## Conformance

An implementation claiming root-identity conformance MUST execute every required coverage tag in
[`../conformance/root-identity/manifest.json`](../conformance/root-identity/manifest.json). The vectors
cover optional absence, current and legacy reads, deterministic current generation, all evidence
states, and malformed evidence. They contain no platform URL, registry format, network operation, or
language-specific API shape.
