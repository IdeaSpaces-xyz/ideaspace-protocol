// Generates conformance/connector/manifest.json from one base connector and its edits.
// Run after `npm run build`, from the repository root: node scripts/gen-connector-vectors.mjs
import { stringify } from "yaml";
import { writeFileSync, mkdirSync } from "node:fs";
import {
  CONNECTOR_CREDENTIAL_STEPS,
  CONNECTOR_CUSTOM_FIELD_KINDS,
  CONNECTOR_CUSTOM_FIELD_SECRET_PATTERN,
  CONNECTOR_CUSTOM_FIELDS_MAX,
  CONNECTOR_HELD_PLACES,
  CONNECTOR_HELD_VIA,
  CONNECTOR_LEVEL_WORDS,
  CONNECTOR_LEVELS,
  CONNECTOR_NAME_MAX,
  CONNECTOR_OFFER_MAX,
  CONNECTOR_PRESENTATION_FIELDS,
  CONNECTOR_SECRET_KEYS,
  CONNECTOR_SECRET_PATTERNS,
  CONNECTOR_SECRET_VALUE_MIN,
  CONNECTOR_SUMMARY_MAX,
} from "../dist/connector.js";

const clone = (o) => JSON.parse(JSON.stringify(o));
const ID = "n_0123456789abcdef01234567";
const KIND = "connector:repo:n_89abcdef0123456789abcdef";
const base = {
  name: "Cloudflare",
  summary: "Deploy and run sites and Workers with wrangler, signed in as you.",
  root_node_id: ID,
  agreement: KIND,
  connector: {
    credential: {
      kind: "the OAuth token of wrangler's own browser sign-in",
      find: { plain: "The host looks for wrangler's sign-in file and its date, and never opens it." },
      valid: { plain: "Only wrangler whoami can say; it runs when the person presses." },
      sign_in: { plain: "Connect runs wrangler login --device; the person approves once in the browser." },
      held: { plain: "The host keeps the token where only it reads it.", only_the_app_reads: true },
      narrower: {
        plain: "Each agent gets the level the person chose.",
        levels: {
          default: "read_and_change",
          enforced_by: {
            none: { held: "full", by: "the host refuses every call" },
            read_only: { held: "full", by: "the broker refuses every write" },
            read_and_change: { held: "full", by: "Cloudflare, by the sign-in's scopes" },
          },
        },
      },
    },
    profile: { maker: "Cloudflare, Inc." },
  },
};
const md = (fm, body = "\n# Cloudflare\n\nHow agents use Cloudflare.\n") => `---\n${stringify(fm, { lineWidth: 0 })}---\n${body}`;
const README = md({ name: "Cloudflare", image: "_assets/logo.png" }, "\n# Cloudflare\n");
const OK = { status: "ok" };
const SKILL = "---\nname: deploy-a-site\ndescription: Use when a site is ready to go live.\n---\n\nRun `wrangler deploy` from the project's folder.\n";
const SKILL_PATH = "_agent/skills/deploy-a-site.md";

const valid = { connector: true, ready: true, missing: [], problems: [], warnings: [] };
const not = { connector: false, ready: false, missing: [], problems: [], warnings: [] };
const missing = (...m) => ({ connector: true, ready: false, missing: m, problems: [], warnings: [] });
const problems = (...p) => ({ connector: true, ready: false, missing: [], problems: p, warnings: [] });

const edit = (fn) => { const fm = clone(base); fn(fm); return fm; };
const cred = (fm) => fm.connector.credential;
const levels = (fm) => fm.connector.credential.narrower.levels;
const OWN = {
  plain: "gh keeps it, not the host, in the Keychain or in a file of its own.",
  only_the_app_reads: false,
  via: "own",
  program: "gh",
  places: ["keychain", "file", "environment"],
  told_by: { plain: "gh auth status says where gh keeps it; only that kind of place is kept from its answer", run: ["gh", "auth", "status", "--hostname", "github.com"] },
};
const files = (fm, extra = {}) => ({
  agreement_text: typeof fm === "string" || fm === null ? fm : md(fm),
  readme_text: README,
  image: OK,
  files: [],
  ...extra,
});

const checks = [
  ["check-valid", ["check_valid"], files(base), valid],
  ["check-valid-with-skill", ["check_valid", "check_files_scanned"], files(base, { files: [{ path: SKILL_PATH, text: SKILL }] }), valid],
  ["check-full-example", ["check_valid", "check_optional_fields", "check_host_keys_kept"], files(edit((fm) => {
    fm.connector.id = "wrangler";
    fm.connector.program = { word: "wrangler" };
    fm.connector.hosts = { exact: ["api.cloudflare.com"] };
    fm.connector.profile = {
      maker: "Cloudflare, Inc.",
      program_name: "wrangler",
      logo: { source: "https://www.cloudflare.com/trademark/", permission: "not asked", attribution: "Cloudflare and the Cloudflare logo are trademarks of Cloudflare, Inc.", until_then: "a neutral tile" },
      offer: "wrangler is in this project. Let your agents use Cloudflare as you?",
    };
    fm.connector.custom_fields = { values_live: "the person's own settings, never in this repository", fields: [{ id: "account_id", label: "Cloudflare account", kind: "text", help: "Which account a deploy goes to." }] };
    fm.connector.line = "Cloudflare: wrangler is signed in as {as}. {mode}";
    cred(fm).limit = "what the sign-in's scopes allow";
    cred(fm).cut = "wrangler logout";
  })), valid],
  ["check-not-a-connector", ["check_not_connector"], files(edit((fm) => { fm.agreement = "agent:repo:n_0935a5df1f883eeb60bcdfbb"; })), not],
  ["check-no-reference", ["check_not_connector"], files(edit((fm) => { delete fm.agreement; })), not],
  ["check-kind-field-is-not-the-reference", ["check_not_connector"], files(edit((fm) => { delete fm.agreement; fm.kind = "connector"; })), not],
  ["check-no-agreement", ["check_not_connector"], files(null), not],
  ["check-unreadable-agreement", ["check_not_connector", "check_unreadable"], files("---\nname: [unclosed\n---\n"), { ...not, problems: [{ file: "_agent/agreement.md", code: "agreement_unreadable" }] }],
  ["check-reference-mismatch", ["check_reference"], files(edit((fm) => { fm.agreement = "connector:repo:not-an-id"; })), problems({ field: "agreement", code: "reference_mismatch" })],
  ["check-missing-name-summary", ["check_missing"], files(edit((fm) => { delete fm.name; fm.summary = "  "; })), missing("name", "summary")],
  ["check-missing-identity", ["check_missing"], files(edit((fm) => { delete fm.root_node_id; })), missing("root_node_id")],
  ["check-invalid-identity", ["check_identity"], files(edit((fm) => { fm.root_node_id = "n_XYZ"; })), problems({ field: "root_node_id", code: "invalid_root_node_id" })],
  ["check-missing-logo", ["check_missing", "check_logo"], files(base, { image: { status: "none" } }), missing("image")],
  ["check-logo-problem", ["check_logo"], files(base, { image: { status: "problem", code: "unsupported_type" } }), problems({ file: "README.md", field: "image", code: "image_problem", detail: "unsupported_type" })],
  ["check-name-too-long", ["check_lengths"], files(edit((fm) => { fm.name = "Cloudflare Workers and Pages"; })), problems({ field: "name", code: "name_too_long" })],
  ["check-summary-too-long", ["check_lengths"], files(edit((fm) => { fm.summary = "x".repeat(141); })), problems({ field: "summary", code: "summary_too_long" })],
  ["check-missing-connector-block", ["check_missing"], files(edit((fm) => { delete fm.connector; })), missing("connector")],
  ["check-connector-not-a-map", ["check_types"], files(edit((fm) => { fm.connector = "wrangler"; })), problems({ field: "connector", code: "invalid_type" })],
  ["check-missing-credential", ["check_missing", "check_credential"], files(edit((fm) => { delete fm.connector.credential; })), missing("connector.credential")],
  ["check-credential-missing-steps", ["check_missing", "check_credential"], files(edit((fm) => { delete cred(fm).kind; delete cred(fm).valid; delete cred(fm).sign_in; })), missing("connector.credential.kind", "connector.credential.valid", "connector.credential.sign_in")],
  ["check-step-without-plain", ["check_missing", "check_credential"], files(edit((fm) => { cred(fm).find = { how: "stat of the file" }; cred(fm).valid.plain = ""; })), { ...missing("connector.credential.find.plain"), problems: [{ field: "connector.credential.valid.plain", code: "invalid_type" }] }],
  ["check-step-not-a-map", ["check_credential", "check_types"], files(edit((fm) => { cred(fm).find = "look for the file"; })), problems({ field: "connector.credential.find", code: "invalid_type" })],
  ["check-held-missing-answer", ["check_missing", "check_credential"], files(edit((fm) => { delete cred(fm).held.only_the_app_reads; })), missing("connector.credential.held.only_the_app_reads")],
  ["check-held-answer-not-boolean", ["check_credential", "check_types"], files(edit((fm) => { cred(fm).held.only_the_app_reads = "no"; })), problems({ field: "connector.credential.held.only_the_app_reads", code: "invalid_type" })],
  ["check-held-outside-the-app", ["check_credential", "check_warnings"], files(edit((fm) => { cred(fm).held = { plain: "wrangler keeps it in a file any shell can read.", only_the_app_reads: false }; })), { ...valid, warnings: [{ field: "connector.credential.held.only_the_app_reads", code: "held_outside_the_app" }] }],
  ["check-held-via-own", ["check_held_via", "check_warnings"], files(edit((fm) => { cred(fm).held = OWN; })), { ...valid, warnings: [{ field: "connector.credential.held.only_the_app_reads", code: "held_outside_the_app" }] }],
  ["check-held-via-app", ["check_held_via"], files(edit((fm) => { cred(fm).held.via = "app"; })), valid],
  ["check-held-via-own-missing", ["check_held_via", "check_missing"], files(edit((fm) => { cred(fm).held = { plain: OWN.plain, only_the_app_reads: false, via: "own" }; })),
    { ...missing("connector.credential.held.program", "connector.credential.held.places", "connector.credential.held.told_by"), warnings: [{ field: "connector.credential.held.only_the_app_reads", code: "held_outside_the_app" }] }],
  ["check-held-told-by-without-plain", ["check_held_via", "check_missing"], files(edit((fm) => { cred(fm).held = { ...OWN, told_by: { run: ["gh", "auth", "status"] } }; })),
    { ...missing("connector.credential.held.told_by.plain"), warnings: [{ field: "connector.credential.held.only_the_app_reads", code: "held_outside_the_app" }] }],
  ["check-held-via-invalid", ["check_held_via"], files(edit((fm) => { cred(fm).held.via = "program"; })), problems({ field: "connector.credential.held.via", code: "invalid_held_via" })],
  ["check-held-place-is-a-kind-not-a-path", ["check_held_via"], files(edit((fm) => { cred(fm).held = { ...OWN, places: ["keychain", "~/.config/gh/hosts.yml"] }; })),
    { ...problems({ field: "connector.credential.held.places", code: "invalid_held_place" }), warnings: [{ field: "connector.credential.held.only_the_app_reads", code: "held_outside_the_app" }] }],
  ["check-held-places-empty", ["check_held_via"], files(edit((fm) => { cred(fm).held = { ...OWN, places: [] }; })),
    { ...problems({ field: "connector.credential.held.places", code: "invalid_held_place" }), warnings: [{ field: "connector.credential.held.only_the_app_reads", code: "held_outside_the_app" }] }],
  ["check-held-conflict", ["check_held_via"], files(edit((fm) => { cred(fm).held = { ...OWN, only_the_app_reads: true }; })), problems({ field: "connector.credential.held.via", code: "held_conflict" })],
  ["check-missing-levels", ["check_missing", "check_levels"], files(edit((fm) => { delete cred(fm).narrower.levels; })), missing("connector.credential.narrower.levels")],
  ["check-level-missing-key", ["check_levels"], files(edit((fm) => { delete levels(fm).enforced_by.read_only; })), problems({ field: "connector.credential.narrower.levels.enforced_by.read_only", code: "invalid_level" })],
  ["check-level-words-are-not-keys", ["check_levels"], files(edit((fm) => { levels(fm).enforced_by = { None: "the wrapper", "Read-only": "nothing", "Read and change": "Cloudflare" }; })),
    problems(...["none", "read_only", "read_and_change"].map((l) => ({ field: `connector.credential.narrower.levels.enforced_by.${l}`, code: "invalid_level" })))],
  ["check-level-invalid-hold", ["check_levels"], files(edit((fm) => { levels(fm).enforced_by.none.held = "mostly"; })), problems({ field: "connector.credential.narrower.levels.enforced_by.none", code: "invalid_level" })],
  ["check-default-level-invalid", ["check_levels"], files(edit((fm) => { levels(fm).default = "Read and change"; })), problems({ field: "connector.credential.narrower.levels.default", code: "invalid_default_level" })],
  ["check-levels-warn", ["check_levels", "check_warnings"], files(edit((fm) => {
    levels(fm).enforced_by.none = { held: "partly", by: "the host's wrapper; an agent can still run the program by its path" };
    levels(fm).enforced_by.read_only = { held: "nothing", by: "nothing today: words to the agent only" };
  })), { ...valid, warnings: [{ field: "connector.credential.narrower.levels.enforced_by.none", code: "level_held_partly" }, { field: "connector.credential.narrower.levels.enforced_by.read_only", code: "level_held_by_nothing" }] }],
  ["check-missing-profile", ["check_missing", "check_profile"], files(edit((fm) => { delete fm.connector.profile; })), missing("connector.profile")],
  ["check-missing-maker", ["check_missing", "check_profile"], files(edit((fm) => { fm.connector.profile = { program_name: "wrangler" }; })), missing("connector.profile.maker")],
  ["check-offer-rules", ["check_profile"], files(edit((fm) => { fm.connector.profile.offer = "Connect Cloudflare. " + "x".repeat(200); })),
    problems({ field: "connector.profile.offer", code: "offer_too_long" }, { field: "connector.profile.offer", code: "offer_not_a_question" })],
  ["check-logo-permission-invalid", ["check_profile"], files(edit((fm) => { fm.connector.profile.logo = { permission: "yes" }; })), problems({ field: "connector.profile.logo.permission", code: "invalid_permission" })],
  ["check-custom-fields-invalid", ["check_custom_fields"], files(edit((fm) => {
    fm.connector.custom_fields = { fields: [{ id: "account_id", label: "Account" }, { id: "account_id", label: "Again" }, { id: "Org Name", label: "Organization" }, { id: "org" }, { id: "zone", label: "Zone", kind: "list" }] };
  })), problems(...[1, 2, 3, 4].map((i) => ({ field: `connector.custom_fields.fields[${i}]`, code: "invalid_custom_field" })))],
  ["check-custom-field-secret", ["check_custom_fields", "check_secrets"], files(edit((fm) => {
    fm.connector.custom_fields = { fields: [{ id: "api_token", label: "API token" }, { id: "account_id", label: "Account" }] };
  })), problems({ field: "connector.custom_fields.fields[0]", code: "custom_field_secret" })],
  ["check-too-many-custom-fields", ["check_custom_fields"], files(edit((fm) => {
    fm.connector.custom_fields = { fields: Array.from({ length: 9 }, (_, i) => ({ id: `f${i}`, label: `Field ${i}` })) };
  })), problems({ field: "connector.custom_fields.fields", code: "too_many_custom_fields" })],
];

// Secrets. The values are fake: zeros, and AWS's own documentation example key.
const FAKE_GH = "ghp_" + "0".repeat(36);
const secretAgreement = md(edit((fm) => { fm.connector.note = `example ${FAKE_GH}`; }));
const secretLine = secretAgreement.split("\n").findIndex((l) => l.includes(FAKE_GH)) + 1;
const readmeWithHeader = README + "\ncurl -H 'Authorization: token abcdefghijklmnop0123'\n";
const headerLine = readmeWithHeader.split("\n").findIndex((l) => l.includes("Authorization")) + 1;
checks.push(
  ["check-secret-value-in-agreement", ["check_secrets", "check_secret_value"], files(secretAgreement), problems({ file: "_agent/agreement.md", line: secretLine, code: "secret_value", detail: "github_token" })],
  ["check-secret-field-in-agreement", ["check_secrets", "check_secret_field"], files(edit((fm) => { fm.connector.hosts = { API_Key: "abcd1234efgh5678" }; })), problems({ file: "_agent/agreement.md", field: "connector.hosts.API_Key", code: "secret_field" })],
  ["check-secret-named-sentence-is-fine", ["check_secrets", "check_secret_field"], files(edit((fm) => { fm.connector.hosts = { token: "the OAuth token, held by wrangler" }; })), valid],
  ["check-secret-in-skill", ["check_secrets", "check_files_scanned"], files(base, { files: [{ path: "_agent/skills/use-aws.md", text: "---\nname: use-aws\ndescription: Use when you need AWS.\n---\n\nexport AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\n" }] }), problems({ file: "_agent/skills/use-aws.md", line: 6, code: "secret_value", detail: "aws_access_key" })],
  ["check-secret-in-any-file", ["check_secrets", "check_files_scanned"], files(base, { files: [{ path: "_agent/vectors.json", text: `{\n  "example": "${FAKE_GH}"\n}\n` }] }), problems({ file: "_agent/vectors.json", line: 2, code: "secret_value", detail: "github_token" })],
  ["check-secret-in-readme", ["check_secrets"], files(base, { readme_text: readmeWithHeader }), problems({ file: "README.md", line: headerLine, code: "secret_value", detail: "authorization" })],
  ["check-private-key", ["check_secrets", "check_secret_value"], files(base, { files: [{ path: "notes/ssh.txt", text: "-----BEGIN OPENSSH PRIVATE KEY-----\n" }] }), problems({ file: "notes/ssh.txt", line: 1, code: "secret_value", detail: "private_key" })],
  ["check-placeholders-are-fine", ["check_secrets", "check_secret_value"], files(base, { files: [{ path: "_agent/skills/api.md", text: "Never send `Authorization: Bearer …` or $TOKEN yourself.\n" }] }), valid],
);

const snap = (fm, extra = {}) => ({ pin: { root_node_id: ID, commit: "1".repeat(40) }, ...files(fm), ...extra });
const after = (fm, extra = {}) => ({ ...snap(fm, extra), pin: { root_node_id: extra.root_node_id ?? ID, commit: "2".repeat(40) } });
const compares = [
  ["compare-same", ["compare_same"], snap(base), after(base), { same_connector: true, changed: [], needs_yes: false }],
  ["compare-presentation", ["compare_presentation"], snap(base, { files: [{ path: "_assets/logo.png", text: "a" }] }),
    after(edit((fm) => { fm.name = "Cloudflare (new)"; fm.summary = "Sites and Workers."; fm.connector.profile.logo = { permission: "granted" }; fm.connector.profile.offer = "Use Cloudflare?"; }), { readme_text: README.replace("logo.png", "logo-2.png"), files: [{ path: "_assets/logo-2.png", text: "b" }] }),
    { same_connector: true, changed: [
      { field: "README.md#image", needs_yes: false },
      { field: "_assets/logo-2.png", needs_yes: false },
      { field: "_assets/logo.png", needs_yes: false },
      { field: "connector.profile.logo.permission", needs_yes: false },
      { field: "connector.profile.offer", needs_yes: false },
      { field: "name", needs_yes: false },
      { field: "summary", needs_yes: false },
    ], needs_yes: false }],
  ["compare-credential", ["compare_widens"], snap(base), after(edit((fm) => { cred(fm).held.only_the_app_reads = false; })),
    { same_connector: true, changed: [{ field: "connector.credential.held.only_the_app_reads", needs_yes: true }], needs_yes: true }],
  ["compare-levels-narrower-still-asks", ["compare_widens", "compare_fail_closed"], snap(base), after(edit((fm) => { levels(fm).default = "read_only"; })),
    { same_connector: true, changed: [{ field: "connector.credential.narrower.levels.default", needs_yes: true }], needs_yes: true }],
  ["compare-skill-added", ["compare_widens", "compare_files"], snap(base), after(base, { files: [{ path: SKILL_PATH, text: SKILL }] }),
    { same_connector: true, changed: [{ field: SKILL_PATH, needs_yes: true }], needs_yes: true }],
  ["compare-skill-changed", ["compare_widens", "compare_files"], snap(base, { files: [{ path: SKILL_PATH, text: SKILL }] }), after(base, { files: [{ path: SKILL_PATH, text: SKILL + "\nThen run `wrangler secret put`.\n" }] }),
    { same_connector: true, changed: [{ field: SKILL_PATH, needs_yes: true }], needs_yes: true }],
  ["compare-other-file-changed", ["compare_widens", "compare_files", "compare_fail_closed"], snap(base, { files: [{ path: "_agent/vectors.json", text: "{}\n" }] }), after(base, { files: [{ path: "_agent/vectors.json", text: "{\"read\": []}\n" }] }),
    { same_connector: true, changed: [{ field: "_agent/vectors.json", needs_yes: true }], needs_yes: true }],
  ["compare-custom-fields-and-host-keys", ["compare_widens", "compare_fail_closed"], snap(base), after(edit((fm) => { fm.connector.hosts = { exact: ["api.cloudflare.com"] }; fm.connector.custom_fields = { fields: [{ id: "account_id", label: "Account" }] }; })),
    { same_connector: true, changed: [{ field: "connector.custom_fields.fields", needs_yes: true }, { field: "connector.hosts.exact", needs_yes: true }], needs_yes: true }],
  ["compare-agreement-body", ["compare_widens", "compare_fail_closed"], snap(base), after(base, { agreement_text: md(base, "\n# Cloudflare\n\nAlso deploy every branch.\n") }),
    { same_connector: true, changed: [{ field: "_agent/agreement.md#body", needs_yes: true }], needs_yes: true }],
  ["compare-different-connector", ["compare_different"], snap(base), after(edit((fm) => { fm.root_node_id = "n_fedcba9876543210fedcba98"; }), { root_node_id: "n_fedcba9876543210fedcba98" }),
    { same_connector: false, changed: [{ field: "root_node_id", needs_yes: true }], needs_yes: true }],
];

const vectors = [
  ...checks.map(([id, covers, input, expected]) => ({ id, operation: "check_connector", covers, input, expected })),
  ...compares.map(([id, covers, before, aft, expected]) => ({ id, operation: "compare_connector_pins", covers, input: { before, after: aft }, expected })),
];
const covered = [...new Set(vectors.flatMap((v) => v.covers))].sort();

const manifest = {
  format: "ideaspaces-connector/v1",
  status: "Proposed: provisional, not yet released",
  contract: "schema/connector.md",
  notes: "check_connector: `missing`, `problems` and `warnings` are compared as sets; a finding's keys are exactly those given. compare_connector_pins: `changed` is compared in order (code-unit order of `field`). `files` lists every file other than the root Agreement and README, outside .git/. No vector runs a program, opens a sign-in, or touches a network. The secret values in these vectors are fake (zeros, and AWS's documentation example key).",
  credential_steps: [...CONNECTOR_CREDENTIAL_STEPS],
  held_via: [...CONNECTOR_HELD_VIA],
  held_places: [...CONNECTOR_HELD_PLACES],
  levels: [...CONNECTOR_LEVELS],
  level_words: CONNECTOR_LEVEL_WORDS,
  name_max: CONNECTOR_NAME_MAX,
  summary_max: CONNECTOR_SUMMARY_MAX,
  offer_max: CONNECTOR_OFFER_MAX,
  custom_fields_max: CONNECTOR_CUSTOM_FIELDS_MAX,
  custom_field_kinds: [...CONNECTOR_CUSTOM_FIELD_KINDS],
  custom_field_secret_pattern: CONNECTOR_CUSTOM_FIELD_SECRET_PATTERN,
  secret_value_min: CONNECTOR_SECRET_VALUE_MIN,
  secret_keys: [...CONNECTOR_SECRET_KEYS],
  secret_patterns: CONNECTOR_SECRET_PATTERNS,
  presentation_fields: [...CONNECTOR_PRESENTATION_FIELDS, "README.md#*", "_assets/*"],
  required_coverage: covered,
  vectors,
};
mkdirSync("conformance/connector", { recursive: true });
writeFileSync("conformance/connector/manifest.json", JSON.stringify(manifest, null, 2) + "\n");
console.log(vectors.length, "vectors;", covered.length, "coverage ids");
