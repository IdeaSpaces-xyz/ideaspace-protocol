# Connector: what a connector repository declares

> Language-neutral contract for the Connector kind (`connector:repo:n_0f751b3a0d17b9028f87f8f3`):
> the fields a connector's root Agreement declares, the kind version, the three declarations a host
> acts on (`get`, `sign_in`, `run`), how a connector is checked from its files alone, and how a pin moves. The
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
| `connector.credential` | yes | `kind` (text) and five steps, `find`, `valid`, `sign_in`, `held`, `narrower`, each with a `plain` sentence. `held.kept_by` is `host` or `own`, and with `own` three more are reported missing: `held.program` (text: the program that keeps it), `held.places` (a list of words for where; the check knows `keychain`, `file`, `encrypted_file` and `environment`, and reads any other as "can't tell") and `held.told_by`, with a `plain` sentence (how the host knows where); `narrower.levels` has `enforced_by` for `none`, `read_only` and `read_and_change`, each `{ held: full\|partly\|nothing, by }`, and a `default` among them. |
| `connector.profile` | no | `maker`, `program_name`, `offer` (text); `logo.permission` one of `granted`, `not needed`, `not asked`, `refused`. |
| `connector.custom_fields` | no | Questions with an `id` and a `label`, never answers; an `id` must not name a secret. |
| `connector.line` | no | The one line an agent is given. |
| `connector.get`, `connector.sign_in`, `connector.run` | no | What a host acts on (below). |

Any other key under `connector` is kept and belongs to the host.

## The kind version

`connector.kind_version` says which version of this page a connector was made for. A reader reports
three things, and refuses nothing on account of them:

- `said`: the version declared, or `null` when none is (a whole number ≥ 1 only; another value is an
  `invalid_type` problem);
- `reads`: the version the reader implements (this page: `1`);
- `newer`: `said` is greater than `reads`. A host shows it as "made for a newer kind".

Every change to this page that changes what a reader reports raises the version and says, here, how a
connector moves to it. **One change doesn't:** giving first fields to a mode, or a shape to a setting, that this page
names and has given none. An older reader still says `not_here_yet`. A newer one says `not_as_declared` until
the builder adds the fields. A new field on a mode that already has some raises the version, and if ignoring it
would be unsafe, it comes as a new mode.

## What a host acts on: `get`, `sign_in`, `run`

Three declarations say what a host does for a connector, the same way for every connector:

| Declaration | What it says | Modes |
|---|---|---|
| `connector.get` | where the program comes from | `npm`, `download`, `found` |
| `connector.sign_in` | how a person signs in: a **list**, one entry or more | `key`, `own`, `browser` |
| `connector.run` | how agents reach the program, and how its state is asked | `mcp_server`, `cli`, `model` |

`get` and `run` are maps with a `mode`. Each entry of `sign_in` is a map with a `mode` and an `id`: a
plain lowercase word (`[a-z][a-z0-9_]{0,31}`), its own within the list, so that a host can keep, show and
remove each sign-in by connector and `id`. All three are optional; one that is there with no `mode`, or an
entry with no `id`, is reported `missing`.

This page defines what a declaration looks like; what a host does with it is the host's. A reader
reports each declaration with its `mode` and whether it is **usable**. One that isn't is reported, never
refused: the connector is still read, and `ready` doesn't depend on it. `why` says which it is:

| `why` | Meaning |
|---|---|
| `not_here_yet` | The mode, or a setting the entry needs, is named on this page and this reader can't use it yet. |
| `unknown_mode` | The mode isn't one this page names. |
| `not_as_declared` | The mode is read here, and its fields aren't as below. |

**This page gives fields to `npm`, `key`, `own` and `cli`.** `download`, `found`, `browser`, `mcp_server`
and `model` are named so that a connector can say what it needs; their fields come in later changes to this
page, and until then they read as `not_here_yet`.

Every argument list below is one to eight **plain arguments**: an optional `-` or `--`, then letters,
digits, `.`, `_` or `-`, optionally `=` and a plain value. No path, no space, no shell.

### `connector.get`, `mode: npm`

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

### An entry of `connector.sign_in`, `mode: key`

A key the person has, such as an API key. The person gives it once; the host keeps it and hands it to the
program each time it starts it. The connector says what to ask for, never a value and never a default.

| Field | Shape |
|---|---|
| `label` | What the person is asked for, one line of at most 80 characters. |
| `env` | The environment variable the program reads: a letter or `_`, then letters, digits or `_`, at most 64. |
| `help` | Optional: one line of at most 300 characters. |
| `where_to_get` | Optional: the `https` address where a person gets one. |
| `shape` | Optional: a regular expression of at most 200 characters, valid by itself, that the **whole** key should match. A key that doesn't is labelled, never refused. |

**A key goes only to a program the host starts itself.** So an entry is usable only when `connector.run` is
`mcp_server`; beside another `run`, or none, it is `not_here_yet`. It never goes to a program an agent's own
shell runs, since it would then sit in the agent's environment.

**How a host hands it over.** Never as an argument or in a file. The environment a program starts with is no
better: on common systems any other program of the same person can read it. So the host sets `env` inside the
program before the program's own code runs, and doesn't start that code when it can't. For a kind of program
where it has no way to do that, it says so and asks the person before using the starting environment. Whatever
the program starts can inherit the variable, so the program, what it starts, and its service can all use the key.

### An entry of `connector.sign_in`, `mode: own`

The program's own sign-in, run on the person's press; the program keeps what it signs in with. (A `key`
or a `browser` sign-in is kept by the host.)

| Field | Shape |
|---|---|
| `login` | The arguments that sign in. |
| `logout` | Optional: the arguments that sign out. |
| `options` | Optional, up to eight: `{ id, flag, label, default }`. An option whose `flag` is not one plain argument starting with `-` is **skipped**: reported by `id`, never offered. |
| `hosts` | Optional, up to four: host names the sign-in page is on. A host may offer an `https` address on one of them as a link. |

`steps`, `code` and `terminal` are reserved for programs whose sign-in needs more than arguments. They have
no shape yet, and an entry with any of them is `not_here_yet`, so no host runs a sign-in that would lack
what it asked for.

### `connector.run`, `mode: cli`

A program that agents run as a command.

| Field | Shape |
|---|---|
| `status` | Optional: how a host asks the program whether it is signed in (below). Without it, the state is never asked. |
| `credential_helper_for` | Optional: `git`, when Git signs in through this program. It is named here and nothing acts on it yet; a reader reports it in `not_yet`. |

| `status` field | Shape |
|---|---|
| `argv` | The arguments that ask. |
| `not_connected` | Optional: the program's typed answer for "not signed in": `exit` (1–255) and `json`, one to eight top-level keys with scalar values that one of its output streams holds as a JSON object. |
| `as` | Optional: a top-level key of the signed-in answer that names who. |

A host reads the answer by type only: exit 0 with a JSON object is signed in; the declared exit with
the declared fields is not signed in; anything else is "couldn't check". Never by prose.

### `connector.credential` beside them

`connector.credential` is what the person is told, and a host runs nothing from it. Each step says in words
what a declaration does:

| Step | Says in words | What a host acts on |
|---|---|---|
| `find` | how the program and its sign-in are found | `get` |
| `valid` | how its state is known, and when it is asked | `run.status` |
| `sign_in` | what happens when the person signs in | the entries of `connector.sign_in` |
| `held` | who keeps the sign-in, for a connector with no entries in `connector.sign_in` | the entry's `mode` |
| `narrower` | what each level allows, and what holds it | `narrower.levels`, which stays here |

**Where `connector.sign_in` has entries, each entry's `mode` says who keeps it, and a host shows that:** the
program for `own`, the host for `key` and `browser`. `held.kept_by` is one value for the whole connector, so a
list may hold more than it can say. When it names a keeper that no entry has, the check warns
(`kept_by_disagrees`).

A connector with no declaration is still a connector: a host shows what it says, and can get, sign in to
and run nothing for it.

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
| `holes` | For a connector: `{ get?, sign_in?, run? }`. `get` and `run` are `{ mode, usable, why?, not_yet? }`; `sign_in` is a list of `{ id, mode, usable, why?, skipped? }` in the connector's order, `id` `null` when it isn't one. |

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
  agents act on what a connector says. A change of `mode`, or of anything in `get`, `sign_in` or `run`, is
  one of them.

Sharing a connector shares the folder. Nothing of anyone's connection travels with it: no token, no
answer to a custom field, no per-agent level.
