# The connector kind

**Status: Proposed.** Provisional, not yet released. Nothing builds on it until it is merged and released.

A **connector** is a repository whose Agreement says that it is one. It describes one outside
service that a person's agents can reach, such as GitHub, Cloudflare through `wrangler`, or
IdeaSpaces itself. It also says which sign-in that service needs and how agents should use it.
It is the same kind of thing as an agent: a repository whose root Agreement names its kind. It is
installed, updated and shared like any repository, at a commit.

**A connector never holds a credential.** It declares the sign-in it needs: what kind it is, who
holds it, how to find it and how to check it. The secret itself stays in the program that made it
or in a store only the host application reads. This contract contains no sign-in, transport, broker
or network code. Running a check, holding a token and enforcing a level are the host's job, and
this page names them only so it can say what a connector declares about each.

## How a repository says it is a connector

Its root `_agent/agreement.md` declares the kind through the `agreement` reference that every
kind already uses (see [`agent-contract.md`](agent-contract.md) and [`root-identity.md`](root-identity.md)):

```yaml
agreement: connector:repo:<root_node_id>
```

The kind is the word before the first `:`. A reader recognizes a connector by the word
`connector`. A reference that names the kind but is not `connector:repo:` followed by a valid root
identity is still a connector, and the check reports `reference_mismatch`. The identity names the repository that
describes the connector kind, as `agent:repo:n_0935a5df1f883eeb60bcdfbb` names the agent kind's.
**Open:** that kind repository has not been formed yet, so it has no identity. Until it has one, a
reader checks the identity's form only and does not compare it against a fixed value.

A repository without this reference is not a connector, and the check below says so. Nothing in
this page changes how any other repository is read.

## The fields

All fields except the logo sit in the root `_agent/agreement.md` frontmatter. The logo is the
repository's identity image (below). The JSON Schema for the frontmatter is
[`connector.schema.json`](connector.schema.json).

A **required** field is one that the connector check reports as missing (see [The check](#the-check)).
A connector that lacks one is still a valid ideaspace: `validateSpace` and every other reader are
unchanged. A host does not offer to connect a connector until its check reports it ready.

| Field | Required | What it is | Rule |
|---|---|---|---|
| `name` | yes | The service's name, as the person knows it: `Cloudflare`, not `wrangler`; `GitHub`, not `gh`. | A string of 1 to 24 characters. |
| `summary` | yes | One line saying what the connector is for, written to the person. | A string of at most 140 characters. |
| `root_node_id` | yes | The connector's identity. An install pins it together with a commit. | Current or legacy form ([`root-identity.md`](root-identity.md)). |
| `agreement` | yes | `connector:repo:<root_node_id>` | See above. |
| `image` in root `README.md` | yes | The logo. | The identity image rule, unchanged ([`assets.md`](assets.md#identity-image)). |
| `connector.maker` | yes | Who makes the service: `Cloudflare, Inc.` | A string. |
| `connector.credential` | yes | The sign-in it needs. It never holds the secret. | See [The credential](#the-credential). |
| `connector.levels` | yes | What holds each of the three levels. | See [The levels](#the-levels). |
| `connector.program` | no | The program the person may know it by: `wrangler`, `gh`. | A string. |
| `connector.logo` | no | Where the logo came from and what its owner allows. | See [The logo](#the-logo). |
| `connector.line` | no | The one line an agent is given about this connector, with `{slots}` the host fills in. | A string. |
| `connector.detect` | no | How the host finds the program on the person's computer, and the question it then asks the person. | See [Detection](#detection). |
| `connector.settings` | no | The values a person supplies when connecting, such as an account or an organization. Only their definitions; never the values. | See [Custom fields](#custom-fields-profile-and-settings). |
| `connector.profile` | no | Anything else this connector needs and another one doesn't. | See [Custom fields](#custom-fields-profile-and-settings). |

The `connector` block belongs only in the root `_agent/agreement.md`. A reader ignores it
anywhere else, as it ignores `agreement` there. Unknown keys are kept and never rejected, as in every
other schema here (`additionalProperties` stays true).

### The logo

The logo is the repository's **identity image**: the `image: _assets/<file>` field in the root
`README.md`, under the existing rules. The file must be PNG, JPEG or WebP, at most 256 KiB, and
must sit inside the repository. An Agreement that carries `image` still names nothing. A connector
does not get a second logo field. An image that fails a check is reported as
`image_problem` with the image's own code.

The commit an install pins already fixes the logo's bytes, so the logo needs no separate checksum.
An identity image is presentation. It proves nothing about who controls the repository, and a host
decides whether to draw it. For example, a host may draw its own neutral tile for a connector it
did not publish, even when that connector carries a service's mark.

The optional `connector.logo` block records the rights to the image, as facts a host reads:

| Key | What it says |
|---|---|
| `source` | The page the image or its terms came from. |
| `licence` | The owner's own words on its use. |
| `permission` | `granted`, `not needed`, `not asked`, or `refused`. |
| `attribution` | The credit line, when the owner asks for one. |

### The credential

`connector.credential` says which sign-in the service needs. It never holds the sign-in itself.

| Key | Required | What it is |
|---|---|---|
| `kind` | yes | What sign-in it is, in words: "the OAuth token of wrangler's own browser sign-in". |
| `held.by` | yes | `program` when the found program keeps its own sign-in (wrangler's file, gh's store); `app` when the host keeps it where only it reads (the Keychain). |
| `held.where` | no | Where, in words. |
| `find` | yes | How the host finds the sign-in. A list of at least one step. |
| `check` | yes | How the host checks that the sign-in still works. A list of at least one step. |
| `connect` | no | How the person signs in, or signs in again when the old sign-in has expired. One step. |
| `cut` | no | How the sign-in is ended. One step. |
| `limit` | no | What the sign-in reaches, in words: the scopes, the accounts. |
| `expires` | no | When it ends, in words, or why it can't be told. |
| `states` | no | One sentence per sign-in state, keyed by state, for the host to show. |

A **step** is an object with a required `how` (words) and at most one of:
- `run`: the program and its arguments, as a non-empty list of strings;
- `path`: a file the host may look at. Looking at a file means checking that it is there and when
  it last changed, never opening it.

A step describes what the host does. It never contains the secret, and the protocol never runs it.

### The levels

Every connector offers the three levels the person chooses between for each agent, in the person's
own words **None · Read-only · Read and change**. The keys are `none`, `read_only` and
`read_and_change`. Every level says what holds it, because the same word means a refusal with one
service and only a request to the agent with another.

```yaml
levels:
  default: read_and_change
  enforced_by:
    none: { held: partly, by: "the app's wrangler wrapper; an agent can still run node_modules/.bin/wrangler" }
    read_only: { held: nothing, by: "nothing today: words to the agent only" }
    read_and_change: { held: full, by: "Cloudflare, by the sign-in's scopes" }
```

- `default` is one of the three keys.
- `held` is `full`, `partly` or `nothing`; `by` says what holds it, in words.
- The check **warns** on every level held `partly` or `nothing`. A host shows such a level as asked
  for and not enforced, or doesn't offer it.

### Detection

`connector.detect` tells the host how to find the program on the person's computer and what to ask
when it finds it. Its keys:

| Key | What it is |
|---|---|
| `places` | Where to look: a list of steps, as in [The credential](#the-credential). |
| `never` | What the host must never do while detecting: a list of sentences. |
| `offer` | The one question the host asks the person when it finds the program. |

Detection is the host's own act, and the protocol neither runs it nor checks its safety. This field
only gives the host's rules a place to sit in the repository.

## Custom fields: `profile` and `settings`

A connector has a fixed part, the fields above, that every host can read. It also has two places
for what one connector needs and another one doesn't:

- **`connector.profile`** holds facts about the connector itself that travel with it, such as a
  documentation page, the hosts it reaches or the version a skill was tested with. It is an open map.
  The protocol gives its keys no meaning, a host reads the ones it knows, and the no-secret rule
  covers it.
- **`connector.settings`** defines the values a person supplies when they connect, such as a
  Cloudflare account or a GitHub organization. It is a list of definitions, each with an `id`
  (a lowercase word with single `_` or `-` between parts), a `label`, and optionally `required`
  (a boolean), `example` and `help`. **The values themselves never go in the repository.** They
  belong to one person's connection, and the host keeps them beside it. A shared connector carries
  the question, never the sender's answer.

## Skills

A connector's skills sit in its `_agent/skills/` folder, in the same form as any other skill
(SPEC §3). They teach an agent how to use the service. The protocol does not compose a connector's
skills into another repository's Agreement. A host offers them to the person, as text to read, and
installs each one into an agent that the person picks. The no-secret rule covers every skill file.

## No secret, anywhere

A connector repository never carries a credential. The check looks for one in three places: the
root Agreement, the root `README.md`, and every file under `_agent/skills/`. It reports a finding in
two cases:

1. **A value shaped like a known secret** on any line. The patterns are listed in the conformance
   manifest (`secret_patterns`): GitHub, Slack, AWS, Google, OpenAI and Anthropic key prefixes, a JWT,
   a PEM private key header, and an `Authorization` or `Bearer` header followed by a long token.
2. **A frontmatter key named like a secret** (`token`, `secret`, `password`, `api_key`, `apikey`,
   `access_token`, `refresh_token`, `client_secret`, `private_key`, compared case-insensitively, at
   any depth) whose value is a string of 8 characters or more with no whitespace.

A finding names the file, and the line or field. **It never repeats the value.** The pattern list
is a floor: it catches the common shapes and grows only by a versioned change. Passing it does not
prove that a repository holds no secret.

## Pinned, installed, updated

- **A pin** is a connector's `root_node_id` together with a full commit id. An installed connector
  is read at its pin. Changing a working copy changes nothing that is installed.
- **Installing** means taking a copy of the repository and reading it at one commit. How the copy
  arrives is the host's business: a clone, a pull, or a person uploading a folder.
- **Updating** means moving the pin to a later commit of the same `root_node_id`. A pin that moves
  to a different identity is not an update: it installs a different connector.
- **Every changed field is shown** to the person before the pin moves. `compare_connector_pins`
  lists the changes.
- **A change that can widen access waits for the person's yes.** The rule fails closed. The only
  changes that don't need a yes are to presentation: `name`, `summary`, the root `README.md` (all
  of it, its `image` included), `connector.maker`, `connector.program` and `connector.logo`. Every
  other change needs a yes, whichever way it goes, and a host does not move the pin without one.
  That covers the credential, the levels, `line`, `detect`, `settings`, `profile`, the Agreement's
  body, unknown keys, and any skill that is added, removed or changed.

Sharing a connector is sharing a repository. The receiver connects with their own sign-in. Nothing
of the sender's connection travels: their token, their `settings` values, their per-agent levels.

## A connector and a profile

An Actor's profile, meaning a person's, an agent's or an organization's, is a repository of a
profile type attached to that Actor, carrying at least a name and a picture. A connector is
**its own profile**. It is already a repository, so it needs no second repository attached to it. It
carries its name and summary where every Agreement does, and its picture where every repository
does, the identity image. When the profile type is written into the protocol, the connector kind
is one more type over the same carriers, and nothing here has to move.

A connector is not an Actor. It does not sign, post or act. Agents act through it, and what they do
is attributed to them and to their person.

## The check

`check_connector` is a pure reading of a connector's files. It performs no network access, runs no
program, opens no file that holds a sign-in, and changes nothing.

**Input:**
- `agreement_text`: the root `_agent/agreement.md`, or null when there is none;
- `readme_text`: the root `README.md`, or null;
- `image`: the identity image's result, `{ status: "ok" | "none" | "problem", code? }`, as read by
  the identity image rule;
- `skills`: a list of `{ path, text }`, one for each file under `_agent/skills/`.

**Result:**

| Field | Meaning |
|---|---|
| `connector` | `true` when the Agreement's `agreement` reference names the connector kind. When it is `false`, every list is empty. |
| `missing` | The required fields that are absent, by dotted path: `summary`, `image`, `connector.credential.check`. |
| `problems` | Fields that are present but wrong, and secrets: `{ field?, file?, line?, code }`. |
| `warnings` | Facts the person should see: `{ field, code }`. |
| `ready` | `true` only when `missing` and `problems` are both empty. |

**Codes:**

| List | Code | When |
|---|---|---|
| problem | `agreement_unreadable` | The Agreement has no frontmatter that can be parsed. `connector` is then `false`. |
| problem | `invalid_type` | A field has the wrong type: a string where a list belongs, a step without `how`. |
| problem | `name_too_long`, `summary_too_long` | Past 24 or 140 characters. |
| problem | `invalid_root_node_id` | `root_node_id` is not in a valid form. |
| problem | `reference_mismatch` | The `agreement` reference is not `connector:repo:` followed by a valid identity. |
| problem | `invalid_held_by` | `held.by` is not `program` or `app`. |
| problem | `invalid_step` | A step's `run` is not a non-empty list of strings, its `path` is not a string, or it has both. |
| problem | `invalid_level` | `enforced_by` lacks one of the three keys, or a `held` is not `full`, `partly` or `nothing`. |
| problem | `invalid_default_level` | `default` is not one of the three keys. |
| problem | `invalid_permission` | `connector.logo.permission` is not one of its four values. |
| problem | `invalid_setting` | A setting has no valid `id` or `label`, or two settings share an `id`. |
| problem | `image_problem` | The identity image failed a check. `detail` carries its code. |
| problem | `secret_value` | A line matched a secret pattern. `detail` carries the pattern's id, never the value. |
| problem | `secret_field` | A frontmatter key named like a secret holds a token-shaped string. |
| warning | `level_held_partly`, `level_held_by_nothing` | As in [The levels](#the-levels). |

## `compare_connector_pins`

Its input is two snapshots, `before` and `after`. Each has a `pin` (`{ root_node_id, commit }`),
the root `agreement_text`, the `readme_text`, and the `skills`. Its result:

| Field | Meaning |
|---|---|
| `same_connector` | `false` when the two identities differ, or either snapshot is not a connector. |
| `changed` | Every changed field, in code-unit order, each with `needs_yes`. An Agreement field is its dotted path (`connector.credential.kind`); a README field is `README.md#<path>`; a file's body is `_agent/agreement.md#body` or `README.md#body`; a skill is its repository path (`_agent/skills/deploy.md`). |
| `needs_yes` | `true` when any change needs a yes, or `same_connector` is `false`. |

Fields are compared by value. Objects are compared key by key, down to their leaves. A list is
compared as one value, at its own path.

## Outside this contract

The following belong to the host: how a copy is fetched, where a token is kept, running a `find`,
`check`, `connect` or `cut` step, deciding when a step may run (for example, only when the person
presses a button), enforcing a level, detecting programs, keeping `settings` values, and drawing the
screen. A host that reads connectors makes its own rules for those acts. This page gives those rules
fields to sit in.

## Conformance

A connector-aware reader executes every vector in
[`../conformance/connector/manifest.json`](../conformance/connector/manifest.json).

## Example

A complete root `_agent/agreement.md` for Cloudflare through `wrangler`. Its `README.md` carries
`image: _assets/logo.png`.

```yaml
---
name: Cloudflare
summary: Your Cloudflare — deploy and run sites and Workers with wrangler, Cloudflare's own tool, signed in as you.
root_node_id: n_0123456789abcdef01234567
agreement: connector:repo:n_89abcdef0123456789abcdef
connector:
  maker: Cloudflare, Inc.
  program: wrangler
  logo:
    source: https://www.cloudflare.com/trademark/
    permission: not asked
    attribution: Cloudflare and the Cloudflare logo are trademarks of Cloudflare, Inc.
  line: "Cloudflare: wrangler is signed in as {as}, with the reach of that sign-in: {reach}. {mode}"
  credential:
    kind: the OAuth token of wrangler's own browser sign-in, or an API token the person made
    held:
      by: program
      where: wrangler's own file, or its own Keychain item; never the app
    find:
      - how: the sign-in file is there, and when it was last written; never opened
        path: ~/Library/Preferences/.wrangler/config/default.toml
    check:
      - how: who, which accounts and which scopes; it sends the token, so only on the person's press
        run: [wrangler, whoami, --json]
    connect:
      how: wrangler's own device sign-in; the person approves once in the browser
      run: [wrangler, login, --device]
    cut:
      how: ends the sign-in, in Terminal too, because it is the same file
      run: [wrangler, logout]
  levels:
    default: read_and_change
    enforced_by:
      none: { held: partly, by: "the app's wrangler wrapper; an agent can still run node_modules/.bin/wrangler" }
      read_only: { held: nothing, by: "nothing today: words to the agent only" }
      read_and_change: { held: full, by: "Cloudflare, by the sign-in's scopes" }
  detect:
    places:
      - how: the project's own wrangler, the nearest one up from the folder
        path: node_modules/.bin/wrangler
    never: [npx wrangler, wrangler whoami, opening the sign-in file]
    offer: wrangler, Cloudflare's tool, is in this project. Let your agents use Cloudflare as you?
  settings:
    - id: account
      label: Cloudflare account
      help: Which account a deploy goes to, when you have more than one.
  profile:
    docs: https://developers.cloudflare.com/workers/wrangler/
---
```
