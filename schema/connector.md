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
| `connector.credential` | yes | `kind` (text) and five steps, `find`, `valid`, `sign_in`, `held`, `narrower`, each with a `plain` sentence. `held.kept_by` is `host` or `own`; it may be left out when `connector.sign_in` has entries (below). When the program keeps a sign-in, three more are reported missing: `held.program` (text: the program that keeps it), `held.places` (a list of words for where; the check knows `keychain`, `file`, `encrypted_file` and `environment`, and reads any other as "can't tell") and `held.told_by`, with a `plain` sentence (how the host knows where); `narrower.levels` has `enforced_by` for `none`, `read_only` and `read_and_change`, each `{ held: full\|partly\|nothing, by }`, and a `default` among them. |
| `connector.profile` | no | `maker`, `program_name`, `offer` (text); `logo.permission` one of `granted`, `not needed`, `not asked`, `refused`. |
| `connector.custom_fields` | no | Questions with an `id` and a `label`, never answers; an `id` must not name a secret. |
| `connector.line` | no | The one line an agent is given. |
| `connector.get`, `connector.sign_in`, `connector.run` | no | What a host acts on (below). |

Any other key under `connector` is kept and belongs to the host. A reader names it in `not_read`, by path and
never by value, and does the same for a key it doesn't know inside `get`, `sign_in` or `run`, and for a `hole` in
a credential step. A typo reads like that, and so does a field for a later host.

## The kind version

`connector.kind_version` says which version of this page a connector was made for. A reader reports
three things, and refuses nothing on account of them:

- `said`: the version declared, or `null` when none is (a whole number ≥ 1 only; another value is an
  `invalid_type` problem);
- `reads`: the version the reader implements (this page: `1`);
- `newer`: `said` is greater than `reads`. A host shows it as "made for a newer kind".

Every change to this page that changes what a reader reports raises the version and says, here, how a
connector moves to it. **One change doesn't:** giving first fields to a mode, or a shape to a setting, that this page
names and has given none. An older reader still says `not_here_yet`. A newer one reads the fields, and says
`not_as_declared` while a required one is missing. A new field on a mode that already has some raises the version,
and if ignoring it would be unsafe, it comes as a new mode.

Until this page is first released, changes stay in version 1.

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

This page defines what a declaration looks like. Where it says what a host does, that is a promise to the person,
and no vector checks it. A reader
reports each declaration with its `mode` and whether it is **usable**. One that isn't is reported, never
refused: the connector is still read, and `ready` doesn't depend on it. `why` says which it is:

| `why` | Meaning |
|---|---|
| `not_here_yet` | The mode, or a setting the entry needs, is named on this page and this reader can't use it yet. |
| `unknown_mode` | The mode isn't one this page names. |
| `not_as_declared` | The mode is read here, and its fields aren't as below. |
| `needs_another` | It needs another declaration that isn't there or can't be used: a `key` needs a usable `mcp_server`, and an `mcp_server` needs a usable `get`. |

**This page gives fields to `npm`, `key`, `own`, `mcp_server` and `cli`.** `download`, `found`, `browser`
and `model` are named so that a connector can say what it needs; their fields come in later changes to this
page, and until then they read as `not_here_yet`.

Every argument list below is one to eight **plain arguments**: an optional `-` or `--`, then letters,
digits, `.`, `_` or `-`, optionally `=` and a plain value. No path, no space, no shell.

### `connector.get`, `mode: npm`

The service's program, from its publisher's official npm package.

| Field | Shape |
|---|---|
| `package` | An npm package name. |
| `publisher` | The publisher's build identity: `repository` (`https://github.com/<owner>/<repo>`), `owner_id` and `repository_id` (decimal digits), `workflow`, `ref` (one ref, or any release tag: below). |
| `other_publishers` | Optional: the same, each with the `packages` it covers. |
| `lockfile` | The publisher's own lockfile at the commit its provenance names: `path` (a plain path), `importer`, and `format` `pnpm` (`pnpm-lock.yaml`, the default) or `npm` (`package-lock.json`). |
| `cooldown_days` | Optional: a whole number ≥ 0. |
| `run.entry` | The program to run, a plain path under `node_modules/`. |
| `run.check` | Optional: how a host checks a new copy before switching to it. `version` (the default) runs the program once with `--version` and expects the version back; `none` runs nothing, and a host labels that. A plain word (`[a-z][a-z0-9_]{0,31}`) a host doesn't know reads as `none`, labelled, and a reader reports it as `run.check` in `not_yet`. |

**`ref` names one ref, or any release tag.** `refs/heads/main` or `refs/tags/v1.2.3` is that very ref. `refs/tags/*`, or
a fixed start such as `refs/tags/v*`, stands for a release tag: one `*`, at the end, and only for tags. The build's tag
then has that start and **ends in the version being installed**, with no digit or dot right before it, so `v11.2.3` isn't
`1.2.3`. The repository, its owner and the workflow stay exact. A `*` anywhere else makes the declaration
`not_as_declared`. A host labels it: "Built from a release tag: anyone who can push a tag to {repository} can release."

A **plain path** is names joined by `/`, each of letters, digits, `@`, `.`, `_`, `+` or `-`, and never `.` or `..`.
No other separator and no percent sign, because a host puts the path in an address or on a disk, where those can
lead out of the place it was meant for. A host also checks where the finished address leads.

### An entry of `connector.sign_in`, `mode: key`

A key the person has, such as an API key. The person gives it once; the host keeps it and hands it to the
program each time it starts it. The connector says what to ask for, never a value and never a default.

| Field | Shape |
|---|---|
| `label` | What the person is asked for, one line of at most 80 characters. |
| `env` | The environment variable the program reads: a letter or `_`, then letters, digits or `_`, at most 64. |
| `help` | Optional: one line of at most 300 characters. |
| `where_to_get` | Optional: the `https` address where a person gets one, of at most 300 characters, with no name or password in it. |
| `shape` | Optional: an ECMAScript regular expression, with no flags, of at most 200 characters, valid by itself, that the **whole** key should match. (`\A` and `\Z` mean the letters there; none is needed.) A key that doesn't match is labelled, never refused. |

**A key goes only to a program the host starts itself.** So an entry is usable only when `connector.run` is
a usable `mcp_server`; beside another `run`, or none, it is `needs_another`. It never goes to a program an agent's own
shell runs, since it would then sit in the agent's environment. **A program never starts with some of its keys missing
and nobody told:** where a connector has more than one, a host hands over each, or says which it can't.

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

### `connector.run`, `mode: mcp_server`

A server of the [Model Context Protocol](https://modelcontextprotocol.io) that the host starts itself: the program
`get` names, speaking the protocol on its standard input and output. Without a usable `get` it is `needs_another`.
Agents reach it only through the host.

| Field | Shape |
|---|---|
| `args` | Optional: the arguments it is started with. |

`url` is reserved for a server its service runs. It has no shape yet, and a declaration with it is `not_here_yet`.

**What each level lets an agent do, by tool.** The host decides which tools an agent sees and which calls it sends on:

- **`none`**: no tool, and the server isn't started for that agent.
- **`read_only`**: the tools the person allows for reading. They start as the ones the server marks
  `readOnlyHint: true`. A tool with no such mark counts as changing something.
- **`read_and_change`**: every tool the person accepted, but those they switched off.

A tool that is off is never listed, and a call to it is refused before the server hears of it. **A choice belongs to
the tool as it was accepted:** its name and everything an agent reads about it. When any of that changes, the tool is
off until the person says yes again, and so is a new tool. A mark is the server's word: a host shows it as that,
and can't check what a tool does or what its arguments let it do.

A server that starts and lists its tools hasn't shown that its service accepts the key. Only a call shows that.

### `connector.run`, `mode: cli`

A program that agents run as a command.

| Field | Shape |
|---|---|
| `status` | Optional: how a host asks the program whether it is signed in (below). Without it, the state is never asked. |
| `credential_helper_for` | Optional: `git`, when Git signs in through this program. It is named here and nothing acts on it yet; a reader reports it in `not_yet`. |

| `status` field | Shape |
|---|---|
| `argv` | The arguments that ask. |
| `not_connected` | Optional: the program's typed answer for "not signed in": `exit` (0–255) and `json`, one to eight top-level keys with scalar values that one of its output streams holds as a JSON object. |
| `as` | Optional: a top-level key of the signed-in answer that names who. Never one named like a secret (`custom_field_secret_pattern` and `secret_keys` in the vectors). |

A host reads the answer by type only, `not_connected` first: the declared exit with the declared fields is not
signed in; then exit 0 with a JSON object is signed in; anything else is "couldn't check". Never by prose. It
shows the value of `as` as one clean line, and not at all when it is shaped like a secret.

### `connector.credential` beside them

`connector.credential` is what the person is told, and a host runs nothing from it. Each step says in words
what a declaration does:

| Step | Says in words | What a host acts on |
|---|---|---|
| `find` | how the program and its sign-in are found | `get` |
| `valid` | how its state is known, and when it is asked | `run.status` |
| `sign_in` | what happens when the person signs in | the entries of `connector.sign_in` |
| `held` | who keeps the sign-in | the entry's `mode` |
| `narrower` | what each level allows, and what holds it | `narrower.levels`, which stays here; for an `mcp_server`, by tool (above) |

**Where `connector.sign_in` has entries, each entry's `mode` says who keeps it, and a host shows that:** the
program for `own`, usable or not, and the host for `key` and `browser` **once that mode is usable there**, and only for
a sign-in made through it. Until then a host shows "not usable here yet" and never that it keeps anything; a
`kept_by: own` is then what the builder says of today, and is shown as the builder's word, with the program and the
place. A mode this page doesn't name is "can't tell".

`held.kept_by` is one value and a list can hold more than it can say, so it may be left out when there are entries. It
is a warning (`kept_by_disagrees`) when it says `host` beside an `own` entry, or `own` beside a usable `key` or
`browser` one. An `own` entry, or `kept_by: own`, gives the label `kept_outside_the_host` and needs `program`, `places`
and `told_by`.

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
| `not_read` | For a connector: each key it declares that this page doesn't name, by path. All of them, since `yes_covers` needs each one; a host shortens the list only where it shows it. Not a warning, and `ready` doesn't depend on it. |

The codes, the secret shapes, the levels' words and every list a check uses are data in
[`conformance/connector/check.json`](../conformance/connector/check.json). A check runs no program,
opens no sign-in, sends nothing and writes nothing. YAML aliases are never expanded.

**Bounds, for the host that reads the folder:** at most 200 files, 256 KiB a file and 1 MiB in all,
outside `.git/`, with no symbolic link followed. What can't be read, a symbolic link, or a read past a bound is
`could_not_check`, never ready.

**What a host may refuse.** Only what it can't read as a connector: no kind reference, frontmatter
that can't be parsed, or `could_not_check`. Everything else a check reports is shown to the person
with what it is (checked, said by the builder, or not checked); whether to use the connector is the
person's choice.

## Pins, and what waits for a yes

- **A pin** is a `root_node_id` and a full commit id. An installed connector is read at its pin.
- **Updating** moves the pin to a later commit of the same `root_node_id`.
- **Every changed field is listed** before the pin moves (`compare_connector_pins`), each with whether
  it waits for the person's yes. **Only the logo moves on its own:** the README's `image`, when its new
  value is a PNG, JPEG or WebP directly under `_assets/` with a plain name (letters, digits, `.`, `_` or `-`); the file it
  names; and `connector.profile.logo.permission`, when its new value is one of its four words. Removing either does too.
  Any other value or key there waits, and so does any other file under `_assets/`, since a skill can point to it. Every other change waits, whichever way it goes, because
  agents act on what a connector says. A change of `mode`, or of anything in `get`, `sign_in` or `run`, is
  one of them.
- **Nothing is left out of the list.** A field is compared by its key path, never by joined text, and a key that isn't
  a plain word is shown in brackets (`connector["a.b"]`). A file is compared as a file, whatever its name. Any other
  difference in a frontmatter's text, such as a comment, is listed as `<file>#text`, and one in the text below it
  as `<file>#body`: agents read the file, not only its fields.

**A yes covers what the host could act on when it was given.** With each yes, a host keeps the check's report of what
it could use, and what it couldn't use or didn't read (`holes` and `not_read`). When a later reader can act on more of
the same files, that part waits for a new yes, though no field changed. Until then the host doesn't act on it, and
the rest keeps working. A yes with no kept report covers none of the three declarations. When a host can act on less,
it says so and asks nothing. `yes_covers` compares the kept report with today's and names what waits: a declaration
that became usable, a setting that was in `not_yet`, an option that was skipped, a key that wasn't read.

Sharing a connector shares the folder. Nothing of anyone's connection travels with it: no token, no
answer to a custom field, no per-agent level.
