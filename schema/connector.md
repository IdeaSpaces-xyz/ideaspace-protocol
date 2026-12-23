# Connector: what a connector repository declares

> Language-neutral contract for the Connector kind (`connector:repo:n_0f751b3a0d17b9028f87f8f3`):
> the fields a connector's root Agreement declares, the kind version, the three hole declarations a
> host can act on, how a connector is checked from its files alone, and how a pin moves. The
> reference implementation is `src/connector.ts`; the vectors are in
> [`conformance/connector/`](../conformance/connector/manifest.json). **Proposed. Kind version 1.**

A **connector** is a repository whose root `_agent/agreement.md` declares
`agreement: connector:repo:n_0f751b3a0d17b9028f87f8f3`. It describes one outside service a person's
agents reach, the sign-in that service needs, and how a host may install, check and sign in to the
service's own program. The kind's own repository explains each field to the people who write them
(`what-a-connector-is.md`); this page is the shape a reader checks.

Two promises hold wherever a connector is read:

- **A connector never holds a credential.** It declares the sign-in it needs and the questions a
  person answers; nothing in the repository is the secret.
- **A connector is pinned by its `root_node_id` and a commit.** A different `root_node_id` is a
  different connector, never an update.

## Fields

All in the root Agreement's frontmatter, except the logo, which is the root `README.md`'s `image`.
Nothing is strictly required: a check reports what is missing, and a connector that lacks a field is
still a valid ideaspace.

| Field | Reported missing | Shape |
|---|---|---|
| `agreement` | — | The kind reference. Without it the folder is not a connector. |
| `name` | yes | Non-empty text. |
| `summary` | no | Non-empty text when present. |
| `root_node_id` | yes | `n_` and 12 or 24 lowercase hex digits. |
| `connector.kind_version` | no | A whole number ≥ 1: the kind version the connector was made for. |
| `connector.credential` | yes | `kind` (text) and five steps, `find`, `valid`, `sign_in`, `held`, `narrower`, each with a `plain` sentence. `held.kept_by` is `host` or `own`; `narrower.levels` has `enforced_by` for `none`, `read_only` and `read_and_change`, each `{ held: full\|partly\|nothing, by }`, and a `default` among them. |
| `connector.profile` | no | `maker`, `program_name`, `offer` (text); `logo.permission` one of `granted`, `not needed`, `not asked`, `refused`. |
| `connector.custom_fields` | no | Questions with an `id` and a `label`, never answers; an `id` must not name a secret. |
| `connector.line` | no | The one line an agent is given. |
| `connector.install` | no | A hole declaration (below). |

Any other key under `connector` is kept and belongs to the host.

## The kind version

`connector.kind_version` says which version of this page a connector was made for. A reader reports
three things, and refuses nothing on account of them:

- `said`: the version declared, or `null` when none is (a whole number ≥ 1 only; another value is an
  `invalid_type` problem);
- `reads`: the version the reader implements (this page: `1`);
- `newer`: `said` is greater than `reads`. A host shows it as "made for a newer kind".

Every change to this page that changes what a reader reports raises the version and says, here, how a
connector moves to it.

## Hole declarations

A **hole** is something a host does for any connector that declares it, the same way for every
connector. This page defines what a declaration looks like; what a host does with it is the host's.
A reader reports, for each declaration present, its `hole` name and whether it is **usable** as
declared. A declaration that isn't usable is reported, not refused: the connector is still read.

Every argument list below is one to eight **plain arguments**: an optional `-` or `--`, then letters,
digits, `.`, `_` or `-`, optionally `=` and a plain value. No path, no space, no shell.

### Install: `connector.install`, `hole: npm_official`

The service's program, from its publisher's official npm package.

| Field | Shape |
|---|---|
| `package` | An npm package name. |
| `publisher` | The publisher's build identity: `repository` (`https://github.com/<owner>/<repo>`), `owner_id` and `repository_id` (decimal digits), `workflow`, `ref`. |
| `other_publishers` | Optional: the same, each with the `packages` it covers. |
| `lockfile` | The publisher's own lockfile at the commit its provenance names: `path` (no `..`), `importer`, and `format` `pnpm` (`pnpm-lock.yaml`, the default) or `npm` (`package-lock.json`). |
| `cooldown_days` | Optional: a whole number ≥ 0. |
| `run.entry` | The program to run, a path under `node_modules/` with no `..`. |
| `run.check` | Optional: how a host checks a new copy before switching to it. `version` (the default) runs the program once with `--version` and expects the version back; `none` runs nothing, and a host labels that. A plain word (`[a-z][a-z0-9_]{0,31}`) a host doesn't know reads as `none`, labelled. |

### Status: `connector.credential.valid`, `hole: status`

| Field | Shape |
|---|---|
| `status.argv` | The arguments that ask the installed program whether it is signed in. |
| `status.not_connected` | Optional: the program's typed answer for "not signed in": `exit` (1–255) and `json`, one to eight top-level keys with scalar values that one of its output streams holds as a JSON object. |
| `status.as` | Optional: a top-level key of the signed-in answer that names who. |

A host reads the answer by type only: exit 0 with a JSON object is signed in; the declared exit with
the declared fields is not signed in; anything else is "couldn't check". Never by prose.

### Sign-in: `connector.credential.sign_in`, `hole: own_login`

The program's own sign-in, run on the person's press; the program keeps what it signs in with.

| Field | Shape |
|---|---|
| `login` | The arguments that sign in. |
| `logout` | Optional: the arguments that sign out. |
| `options` | Optional, up to eight: `{ id, flag, label, default }`. An option whose `flag` is not one plain argument starting with `-` is **skipped**: reported by `id`, never offered. |
| `hosts` | Optional, up to four: host names the sign-in page is on. A host may offer an `https` address on one of them as a link. |

## The check

A check reads a connector from its files' text and reports:

| Field | Meaning |
|---|---|
| `connector` | The Agreement's `agreement` names this kind. When `false`, the lists are empty except an `agreement_unreadable` or `could_not_check` problem. |
| `ready` | `missing` and `problems` are both empty. |
| `missing` | What is missing, by dotted path. |
| `problems` | What is present but wrong, and secrets: `{ field?, file?, line?, code, detail? }`. A secret is named by its file, line and shape id, **never its value**. |
| `warnings` | What the person should see: `{ field, code }`. |
| `kind_version` | For a connector: `{ said, reads, newer }`. |
| `holes` | For a connector: `{ install?, status?, sign_in? }`, each `{ hole, usable, skipped? }`. |

The codes, the secret shapes, the levels' words and every list a check uses are data in
[`conformance/connector/check.json`](../conformance/connector/check.json). A check runs no program,
opens no sign-in, sends nothing and writes nothing. YAML aliases are never expanded.

**Bounds, for the host that reads the folder:** at most 200 files, 256 KiB a file and 1 MiB in all,
outside `.git/`, with no symbolic link followed. What can't be read, or is read past a bound, is
`could_not_check`, never ready.

**What a host may refuse.** Only what it can't read as a connector: no kind reference, frontmatter
that can't be parsed, or `could_not_check`. Everything else a check reports is shown to the person
with what it is (checked, said by the builder, or not checked); whether to use the connector is the
person's choice.

## Pins, and what waits for a yes

- **A pin** is a `root_node_id` and a full commit id. An installed connector is read at its pin.
- **Updating** moves the pin to a later commit of the same `root_node_id`.
- **Every changed field is listed** before the pin moves (`compare_connector_pins`), each with whether
  it waits for the person's yes. **Only the logo moves on its own:** the README's `image`, files under
  `_assets/`, and `connector.profile.logo`. Every other change waits, whichever way it goes, because
  agents act on what a connector says.

Sharing a connector shares the folder. Nothing of anyone's connection travels with it: no token, no
answer to a custom field, no per-agent level.
