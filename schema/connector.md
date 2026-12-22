# The connector kind

**Status: Proposed.** Provisional, not yet released. Nothing builds on it until it is merged and released.

A **connector** is a repository whose Agreement says that it is one. It describes one outside
service that a person's agents can reach, such as GitHub, Cloudflare through `wrangler`, or
IdeaSpaces itself. It also says which sign-in that service needs and how agents should use it.
It is the same kind of thing as an agent: a repository whose root Agreement names its kind. It is
installed, updated and shared like any repository, at a commit.

**A connector never holds a credential.** It declares the sign-in it needs: what kind it is, how to
find it, how to tell whether it still works, how the person signs in again, who can read it, and
what narrower credential agents get. The secret itself stays in the program that made it or in a
store only the host reads. This contract contains no sign-in, transport, broker or network code.
Running a check, holding a token and enforcing a level are the host's job, and this page names them
only so it can say what a connector declares about each.

## How a repository says it is a connector

Its root `_agent/agreement.md` declares the kind through the `agreement` reference that every
kind already uses (see [`agent-contract.md`](agent-contract.md) and [`root-identity.md`](root-identity.md)):

```yaml
agreement: connector:repo:<root_node_id>
```

The kind is the word before the first `:`. A reader recognizes a connector by the word
`connector`. A reference that names the kind but is not `connector:repo:` followed by a valid root
identity is still a connector, and the check reports `reference_mismatch`. The identity names the
repository that describes the connector kind, as `agent:repo:n_0935a5df1f883eeb60bcdfbb` names the
agent kind's. **Open:** that kind repository has not been formed yet, so it has no identity. Until
it has one, a reader checks the identity's form only and does not compare it against a fixed value.

A repository without this reference is not a connector, and the check says so. Nothing in this page
changes how any other repository is read.

## The fields

The logo is the repository's identity image (below). Every other field sits in the root
`_agent/agreement.md` frontmatter. The JSON Schema for that frontmatter is
[`connector.schema.json`](connector.schema.json). A connector's frontmatter has three parts. The
**credential** comes first because it is the core. The **profile** is what a screen draws. The
**custom fields** hold what one connector needs and another one doesn't.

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
| `connector.credential` | yes | The sign-in, in five steps. It never holds the secret. | See [The credential](#the-credential-in-five-steps). |
| `connector.profile` | yes | What a screen draws beside the name. | See [The profile](#the-profile). |
| `connector.custom_fields` | no | Definitions of the values a person supplies when connecting. Never the values. | See [Custom fields](#custom-fields). |
| `connector.line` | no | The one line an agent is given about this connector, with `{slots}` the host fills in. | A string. |

Any other key under `connector` is kept and belongs to the host. Examples are `program`, `hosts`,
`reach` and a slug `id`; the protocol gives them no meaning. The `connector` block belongs only in
the root `_agent/agreement.md`. A reader ignores it anywhere else, as it ignores `agreement` there.
Unknown keys are kept and never rejected, as in every other schema here.

## The credential, in five steps

`connector.credential` says which sign-in the service needs. It never holds the secret. It has a
`kind`, which says in words what sign-in it is, and five steps in this order. Each step has a
required `plain` sentence, the words the person reads. It may also have fields of the host's own,
which the protocol keeps and does not read.

| Step | Field | What `plain` says | Fields the protocol reads |
|---|---|---|---|
| 1. Find the sign-in | `find` | Where the sign-in is looked for, and what looking does and never does. | none |
| 2. Know whether it still works | `valid` | Who checks it, and when. | none |
| 3. Ask the person to sign in again | `sign_in` | The service's own sign-in flow, run when the person presses. | none |
| 4. Keep the token where only the host reads it | `held` | Where the token is kept. | `only_the_app_reads`, required: `true` or `false`; `via`, and with `via: own` its `program`, `places` and `told_by` (below) |
| 5. Give an agent a narrower credential | `narrower` | What narrower credential agents get today, "none" included. | `levels`, required (below) |

`only_the_app_reads` is `false` when a program the person installed keeps its own sign-in somewhere any
of the person's shells can read, such as wrangler's file or gh's store. The check **warns** on
`false`: the person should see it.

### A credential the connector's own program keeps (Proposed)

Sometimes the host does not hold the token. The person's own program keeps it: `gh` keeps GitHub's
and `wrangler` keeps Cloudflare's. The host then finds the program and tells agents about it, and it
never takes the token. `held.via` says which case applies:

| `via` | Who keeps the token |
|---|---|
| `app` | The host, where only it reads it. |
| `own` | The connector's own program, in a place the program chooses. |

`via` is optional, and when it is absent nothing is said either way. With `via: own`, three more
fields are required:

| Key | What it is |
|---|---|
| `program` | The program that keeps the token, by the name the person runs it by: `gh`, `wrangler`. |
| `places` | Where that program may keep the token, as **kinds of place**, a non-empty list taken from: `keychain` (the system's keychain or keyring), `file` (a file of the program's own, in plain text), `encrypted_file` (a file of its own whose key is in the keychain), and `environment` (a variable in the person's shell). |
| `told_by` | How the host learns which of those places is in use without reading the token. It is a step: a `plain` sentence, plus the program's own status command (`gh auth status`) or a check that a file is there, never an open of it. |

With `via: own`, `only_the_app_reads` is `false`: any program the person runs can use the token. A
`true` value is the problem `held_conflict`.

**What a screen may truthfully say** is the program's name and one kind of place: for example,
that gh keeps the sign-in in the Keychain, or that wrangler keeps it in a file of its own. It says
that kind of place only when `told_by` returned it and it is one of the declared `places`. In every
other case the screen says it can't tell, and it never guesses. It never shows the token, any part
of it, a path, or the account the token belongs to, because a status command's output can carry
all of them. The host reads the kind of place from that output, and keeps nothing else from it.

`via: own` changes nothing about the levels. A level that only the program could enforce still
says `partly` or `nothing`.

`limit`, `expires`, `cut` and `scope` may sit beside the steps, in words. Running any step, and
deciding when a step may run (for example, only when the person presses a button), belongs to the host.

### The levels

A person chooses one of three levels for each agent: **None**, **Read-only**, or **Read and
change**. The keys are `none`, `read_only` and `read_and_change`. The words are for display, so a
change to the words never changes a key. Every level says what holds it, because the same word
means a refusal with one service and only a request to the agent with another.

```yaml
narrower:
  plain: None today. Cloudflare has no read-only scope for Workers; Read-only is words.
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

## The profile

`connector.profile` holds what a screen draws beside the name and the summary.

| Key | Required | What it is | Rule |
|---|---|---|---|
| `maker` | yes | Who makes the service: `Cloudflare, Inc.` | A string. |
| `program_name` | no | The program the person may know it by: `wrangler`, `gh and git`. | A string. |
| `logo` | no | The rights to the logo (below). | An object. |
| `offer` | no | The one question a host asks when it finds the program. | A string of at most 200 characters, ending in `?`. |

A connector does not declare whose voice it speaks in, or that it is "ours". A repository cannot
vouch for itself. The host decides that from where the connector came from.

### The logo

The logo is the repository's **identity image**: the `image: _assets/<file>` field in the root
`README.md`, under the existing rules. The file must be PNG, JPEG or WebP (no SVG in this version),
at most 256 KiB, and inside the repository. A connector does not get a second logo field. An image
that fails a check is reported as `image_problem`, with the image's own code.

The commit an install pins already fixes the logo's bytes, so the logo needs no separate checksum.
An identity image is presentation. It proves nothing about who controls the repository, and a host
decides whether to draw it. A host may draw its own tile instead, for example for a connector it did
not publish, even when the image carries a service's mark. When the owner of a service's mark
hasn't allowed its use, the connector's image is a neutral tile, not the mark.

`connector.profile.logo` records the rights to the mark, as facts a host reads:

| Key | What it says |
|---|---|
| `source` | The page the mark or its terms came from. |
| `licence` | The owner's own words on its use. |
| `permission` | `granted`, `not needed`, `not asked`, or `refused`. |
| `attribution` | The credit line, when the owner asks for one. |
| `until_then` | What is drawn until permission is granted, in words. |

## Custom fields

`connector.custom_fields` holds what one connector needs and another one doesn't, such as a
Cloudflare account or a GitHub organization. **It holds the questions, never the answers.** The
values belong to one person's connection, and the host keeps them beside it. A shared connector
must not carry one person's account.

```yaml
custom_fields:
  values_live: the person's own settings on this computer, never in this repository
  fields:
    - id: account_id
      label: Cloudflare account
      help: Which of your accounts a deploy goes to when the project doesn't say.
      kind: text
```

- `fields` is a list of at most **8** definitions. Each one has an `id` (a lowercase word, with
  single `_` or `-` between its parts, unique in the list) and a `label`.
- `kind`, when given, is `text`, `choice`, `yes_no` or `number`. `help`, `pattern`, `default`,
  `set_by` and `goes_into` are the host's.
- **A custom field is never a credential.** The check reports a field whose `id` names a secret
  (`token`, `secret`, `password`, `passwd`, `api_key`, `apikey`, `private_key`, `credential`) as
  `custom_field_secret`. A sign-in belongs in the credential.
- Where a value may go (a `{slot}` in the line, an argument to a check) is the host's to enforce.
  A value never widens what an agent can reach.

## Skills and other files

A connector's skills sit in its `_agent/skills/` folder, in the same form as any other skill
(SPEC §3). They teach an agent how to use the service. The protocol does not compose a connector's
skills into another repository's Agreement. A host offers them to the person, as text to read, and
installs each one into an agent that the person picks. A connector may carry other files, for example
`_agent/vectors.json` with the claims its host's checks run. The no-secret rule and the update rule
cover every file.

## No secret, anywhere

A connector repository never carries a credential. The check reads **every file** in the repository
outside `.git/` and does not follow symbolic links. It reports a finding in two cases:

1. **A value shaped like a known secret** on any line of any file. The patterns are listed in the
   conformance manifest (`secret_patterns`): GitHub, Slack, AWS, Google, OpenAI and Anthropic key
   prefixes, a JWT, a PEM private key header, and an `Authorization` or `Bearer` header followed by
   a long token.
2. **A frontmatter key named like a secret** (`token`, `secret`, `password`, `api_key`, `apikey`,
   `access_token`, `refresh_token`, `client_secret`, `private_key`, compared case-insensitively, at
   any depth, in any Markdown file) whose value is a string of 8 characters or more with no whitespace.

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
  changes that don't need a yes are to presentation: `name`, `summary`, `connector.profile.maker`,
  `connector.profile.program_name`, `connector.profile.logo`, `connector.profile.offer`, the root
  `README.md` (all of it, its `image` included), and files under `_assets/`. Every other change needs
  a yes, whichever way it goes, and a host does not move the pin without one. That covers the
  credential, the levels, the custom fields, the line, host keys, the Agreement's body, any skill or
  other file that is added, removed or changed, and keys the protocol doesn't know.

Sharing a connector is sharing a repository. The receiver connects with their own sign-in. Nothing
of the sender's connection travels: their token, their custom field values, their per-agent levels.

## A connector and a profile

An Actor's profile, meaning a person's, an agent's or an organization's, is a repository of a
profile type attached to that Actor, carrying at least a name and a picture. A connector is
**its own profile**, as an agent's repository is. It is already a repository, so it needs no second
repository attached to it. One repository means one commit to pin and one thing to read before an
install. It carries its name and summary where every Agreement does, and its picture where every
repository does, the identity image. When the profile type is written into the protocol, the
connector kind is one more type over the same carriers, and nothing here has to move.

A connector is not an Actor. It does not sign, post or act. Agents act through it, and what they do
is attributed to them and to their person.

## The check

`check_connector` is a pure reading of a connector's files. It performs no network access, runs no
program, and changes nothing.

**Input:**
- `agreement_text`: the root `_agent/agreement.md`, or null when there is none;
- `readme_text`: the root `README.md`, or null;
- `image`: the identity image's result, `{ status: "ok" | "none" | "problem", code? }`, as read by
  the identity image rule;
- `files`: a list of `{ path, text }`, one for every other file in the repository outside `.git/`
  (skills included), with repository-relative paths.

**Result:**

| Field | Meaning |
|---|---|
| `connector` | `true` when the Agreement's `agreement` reference names the connector kind. When it is `false`, every list is empty except an `agreement_unreadable` problem. |
| `missing` | The required fields that are absent, by dotted path: `summary`, `image`, `connector.credential.valid.plain`. |
| `problems` | Fields that are present but wrong, and secrets: `{ field?, file?, line?, code, detail? }`. |
| `warnings` | Facts the person should see: `{ field, code }`. |
| `ready` | `true` only when `missing` and `problems` are both empty. |

**Codes:**

| List | Code | When |
|---|---|---|
| problem | `agreement_unreadable` | The Agreement has no frontmatter that can be parsed. `connector` is then `false`. |
| problem | `invalid_type` | A field has the wrong type: a string where an object belongs, a `plain` that is empty. |
| problem | `name_too_long`, `summary_too_long` | Past 24 or 140 characters. |
| problem | `invalid_root_node_id` | `root_node_id` is not in a valid form. |
| problem | `reference_mismatch` | The `agreement` reference is not `connector:repo:` followed by a valid identity. |
| problem | `invalid_level` | `enforced_by` lacks one of the three keys, or a level's `held` is not `full`, `partly` or `nothing`, or its `by` is empty. |
| problem | `invalid_default_level` | `default` is not one of the three keys. |
| problem | `invalid_permission` | `profile.logo.permission` is not one of its four values. |
| problem | `offer_too_long`, `offer_not_a_question` | The offer is past 200 characters, or doesn't end in `?`. |
| problem | `invalid_custom_field` | A field has no valid `id` or `label`, repeats an `id`, or has an unknown `kind`. |
| problem | `too_many_custom_fields` | More than 8. |
| problem | `custom_field_secret` | A field's `id` names a secret. |
| problem | `image_problem` | The identity image failed a check. `detail` carries its code. |
| problem | `secret_value` | A line matched a secret pattern. `detail` carries the pattern's id, never the value. |
| problem | `secret_field` | A frontmatter key named like a secret holds a token-shaped string. |
| problem | `invalid_held_via` | `held.via` is not `app` or `own`. |
| problem | `invalid_held_place` | `held.places` is empty, or holds something other than the four kinds of place. |
| problem | `held_conflict` | `held.via` is `own` while `only_the_app_reads` is `true`. |
| warning | `held_outside_the_app` | `held.only_the_app_reads` is `false`. |
| warning | `level_held_partly`, `level_held_by_nothing` | As in [The levels](#the-levels). |

## `compare_connector_pins`

Its input is two snapshots, `before` and `after`. Each has a `pin` (`{ root_node_id, commit }`)
and the same files as the check's input. Its result:

| Field | Meaning |
|---|---|
| `same_connector` | `false` when the two identities differ, or either snapshot is not a connector. |
| `changed` | Every changed field, in code-unit order, each with `needs_yes`. An Agreement field is its dotted path (`connector.credential.kind`). A README field is `README.md#<path>`. A file's body is `_agent/agreement.md#body` or `README.md#body`. Any other file is its repository path (`_agent/skills/deploy.md`). |
| `needs_yes` | `true` when any change needs a yes, or `same_connector` is `false`. |

Fields are compared by value. Objects are compared key by key, down to their leaves. A list is
compared as one value, at its own path.

## Outside this contract

The following belong to the host: how a copy is fetched, where a token is kept, running a step,
deciding when a step may run, enforcing a level, detecting programs, keeping custom field values,
deciding whose connector to vouch for, and drawing the screen. A host that reads connectors makes
its own rules for those acts. This page gives those rules fields to sit in.

## Conformance

A connector-aware reader executes every vector in
[`../conformance/connector/manifest.json`](../conformance/connector/manifest.json).

## Example

A root `_agent/agreement.md` for Cloudflare through `wrangler`. Its `README.md` carries
`image: _assets/tile.png`, a neutral tile, because Cloudflare's mark needs its owner's written yes.
The host's own fields (`program`, `hosts`, `reach`) are left out here.

```yaml
---
name: Cloudflare
summary: "Your Cloudflare: deploy and run sites and Workers with wrangler, Cloudflare's own tool, signed in as you."
root_node_id: n_0123456789abcdef01234567
agreement: connector:repo:n_89abcdef0123456789abcdef
connector:
  credential:
    kind: the OAuth token of wrangler's own browser sign-in, or an API token the person made
    find:
      plain: The host looks for wrangler's sign-in file and its date, and never opens it.
    valid:
      plain: Only `wrangler whoami` can say, and it sends the token, so it runs when the person presses.
    sign_in:
      plain: Connect runs wrangler's own `wrangler login --device`; the person approves once in the browser.
    held:
      plain: wrangler keeps it, not the host, in a file any of the person's shells can read.
      only_the_app_reads: false
      via: own
      program: wrangler
      places: [file, encrypted_file, environment]
      told_by:
        plain: whether wrangler's sign-in file or its encrypted file is there; neither is opened
        path: ~/Library/Preferences/.wrangler/config/
    narrower:
      plain: None today. Cloudflare has no read-only scope for Workers; Read-only is words.
      levels:
        default: read_and_change
        enforced_by:
          none: { held: partly, by: "the app's wrangler wrapper; an agent can still run node_modules/.bin/wrangler" }
          read_only: { held: nothing, by: "nothing today: words to the agent only" }
          read_and_change: { held: full, by: "Cloudflare, by the sign-in's scopes" }
    cut: "`wrangler logout`, which ends the Terminal's sign-in too: it is the same file."
  profile:
    maker: Cloudflare, Inc.
    program_name: wrangler
    logo:
      source: https://www.cloudflare.com/trademark/
      permission: not asked
      attribution: Cloudflare and the Cloudflare logo are trademarks of Cloudflare, Inc.
      until_then: the name in text and a neutral tile with its first letter
    offer: wrangler, Cloudflare's tool, is in this project. Let your agents use Cloudflare as you?
  custom_fields:
    values_live: the person's own settings on this computer, never in this repository
    fields:
      - id: account_id
        label: Cloudflare account
        kind: text
  line: "Cloudflare: wrangler is signed in as {as}, with the reach of that sign-in: {reach}. {mode}"
---
```
