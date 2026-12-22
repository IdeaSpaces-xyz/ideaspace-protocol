// Generates conformance/connector/manifest.json from one base connector and its edits.
// Run after `npm run build`, from the repository root: node scripts/gen-connector-vectors.mjs
import { stringify } from "yaml";
import { writeFileSync, mkdirSync } from "node:fs";

const clone = (o) => JSON.parse(JSON.stringify(o));
const ID = "n_0123456789abcdef01234567";
const KIND = "connector:repo:n_89abcdef0123456789abcdef";
const base = {
  name: "Cloudflare",
  summary: "Deploy and run sites and Workers with wrangler, signed in as you.",
  root_node_id: ID,
  agreement: KIND,
  connector: {
    maker: "Cloudflare, Inc.",
    program: "wrangler",
    credential: {
      kind: "the OAuth token of wrangler's own browser sign-in",
      held: { by: "program" },
      find: [{ how: "the sign-in file is there; never opened", path: "~/Library/Preferences/.wrangler/config/default.toml" }],
      check: [{ how: "who and which scopes, on the person's press", run: ["wrangler", "whoami", "--json"] }],
    },
    levels: {
      default: "read_and_change",
      enforced_by: {
        none: { held: "full", by: "the app refuses every call" },
        read_only: { held: "full", by: "the broker refuses every write" },
        read_and_change: { held: "full", by: "Cloudflare, by the sign-in's scopes" },
      },
    },
  },
};
const md = (fm, body = "\n# Cloudflare\n\nHow agents use Cloudflare.\n") => `---\n${stringify(fm, { lineWidth: 0 })}---\n${body}`;
const README = md({ name: "Cloudflare", image: "_assets/logo.png" }, "\n# Cloudflare\n");
const OK = { status: "ok" };
const SKILL = "---\nname: deploy-a-site\ndescription: Use when a site is ready to go live.\n---\n\nRun `wrangler deploy` from the project's folder.\n";

const valid = { connector: true, ready: true, missing: [], problems: [], warnings: [] };
const not = { connector: false, ready: false, missing: [], problems: [], warnings: [] };
const missing = (...m) => ({ connector: true, ready: false, missing: m, problems: [], warnings: [] });
const problems = (...p) => ({ connector: true, ready: false, missing: [], problems: p, warnings: [] });

const edit = (fn) => { const fm = clone(base); fn(fm); return fm; };
const files = (fm, extra = {}) => ({
  agreement_text: typeof fm === "string" || fm === null ? fm : md(fm),
  readme_text: README,
  image: OK,
  skills: [],
  ...extra,
});

const checks = [
  ["check-valid", ["check_valid"], files(base), valid],
  ["check-valid-with-skill", ["check_valid", "check_skills_scanned"], files(base, { skills: [{ path: "_agent/skills/deploy-a-site.md", text: SKILL }] }), valid],
  ["check-full-example", ["check_valid", "check_optional_fields"], files(edit((fm) => {
    Object.assign(fm.connector, {
      logo: { source: "https://www.cloudflare.com/trademark/", permission: "not asked", attribution: "Cloudflare and the Cloudflare logo are trademarks of Cloudflare, Inc." },
      line: "Cloudflare: wrangler is signed in as {as}. {mode}",
      detect: { places: [{ how: "the project's own wrangler", path: "node_modules/.bin/wrangler" }], never: ["npx wrangler"], offer: "wrangler is in this project. Let your agents use Cloudflare as you?" },
      settings: [{ id: "account", label: "Cloudflare account", required: false, help: "Which account a deploy goes to." }],
      profile: { docs: "https://developers.cloudflare.com/workers/wrangler/", hosts: ["api.cloudflare.com"] },
    });
    fm.connector.credential.held.where = "wrangler's own file; never the app";
    fm.connector.credential.connect = { how: "wrangler's own device sign-in", run: ["wrangler", "login", "--device"] };
    fm.connector.credential.cut = { how: "ends the sign-in, in Terminal too", run: ["wrangler", "logout"] };
    fm.connector.credential.states = { expired: "Cloudflare's sign-in has ended. Sign in again?" };
  })), valid],
  ["check-not-a-connector", ["check_not_connector"], files(edit((fm) => { fm.agreement = "agent:repo:n_0935a5df1f883eeb60bcdfbb"; })), not],
  ["check-no-reference", ["check_not_connector"], files(edit((fm) => { delete fm.agreement; })), not],
  ["check-no-agreement", ["check_not_connector"], files(null), not],
  ["check-unreadable-agreement", ["check_not_connector", "check_unreadable"], files("---\nname: [unclosed\n---\n"), { ...not, problems: [{ file: "_agent/agreement.md", code: "agreement_unreadable" }] }],
  ["check-reference-mismatch", ["check_reference"], files(edit((fm) => { fm.agreement = "connector:repo:not-an-id"; })), problems({ field: "agreement", code: "reference_mismatch" })],
  ["check-missing-name-summary", ["check_missing"], files(edit((fm) => { delete fm.name; fm.summary = "  "; })), missing("name", "summary")],
  ["check-missing-identity", ["check_missing"], files(edit((fm) => { delete fm.root_node_id; })), missing("root_node_id")],
  ["check-invalid-identity", ["check_identity"], files(edit((fm) => { fm.root_node_id = "n_XYZ"; })), problems({ field: "root_node_id", code: "invalid_root_node_id" })],
  ["check-missing-logo", ["check_missing", "check_logo"], files(base, { image: { status: "none" } }), missing("image")],
  ["check-logo-problem", ["check_logo"], files(base, { image: { status: "problem", code: "too_large" } }), problems({ file: "README.md", field: "image", code: "image_problem", detail: "too_large" })],
  ["check-name-too-long", ["check_lengths"], files(edit((fm) => { fm.name = "Cloudflare Workers and Pages"; })), problems({ field: "name", code: "name_too_long" })],
  ["check-summary-too-long", ["check_lengths"], files(edit((fm) => { fm.summary = "x".repeat(141); })), problems({ field: "summary", code: "summary_too_long" })],
  ["check-missing-connector-block", ["check_missing"], files(edit((fm) => { delete fm.connector; })), missing("connector")],
  ["check-missing-maker", ["check_missing"], files(edit((fm) => { delete fm.connector.maker; })), missing("connector.maker")],
  ["check-missing-credential", ["check_missing", "check_credential"], files(edit((fm) => { delete fm.connector.credential; })), missing("connector.credential")],
  ["check-credential-without-find-and-check", ["check_missing", "check_credential"], files(edit((fm) => { delete fm.connector.credential.find; fm.connector.credential.check = []; })), missing("connector.credential.find", "connector.credential.check")],
  ["check-credential-missing-kind-held", ["check_missing", "check_credential"], files(edit((fm) => { delete fm.connector.credential.kind; fm.connector.credential.held = {}; })), missing("connector.credential.kind", "connector.credential.held.by")],
  ["check-held-by-invalid", ["check_credential"], files(edit((fm) => { fm.connector.credential.held.by = "agent"; })), problems({ field: "connector.credential.held.by", code: "invalid_held_by" })],
  ["check-step-run-and-path", ["check_steps"], files(edit((fm) => { fm.connector.credential.find[0].run = ["stat"]; })), problems({ field: "connector.credential.find[0]", code: "invalid_step" })],
  ["check-step-run-not-a-list", ["check_steps"], files(edit((fm) => { fm.connector.credential.check[0].run = "wrangler whoami"; })), problems({ field: "connector.credential.check[0]", code: "invalid_step" })],
  ["check-step-without-how", ["check_steps"], files(edit((fm) => { delete fm.connector.credential.check[0].how; })), problems({ field: "connector.credential.check[0]", code: "invalid_type" })],
  ["check-find-not-a-list", ["check_steps"], files(edit((fm) => { fm.connector.credential.find = "look for the file"; })), problems({ field: "connector.credential.find", code: "invalid_type" })],
  ["check-missing-levels", ["check_missing", "check_levels"], files(edit((fm) => { delete fm.connector.levels; })), missing("connector.levels")],
  ["check-level-missing-key", ["check_levels"], files(edit((fm) => { delete fm.connector.levels.enforced_by.read_only; })), problems({ field: "connector.levels.enforced_by.read_only", code: "invalid_level" })],
  ["check-level-invalid-hold", ["check_levels"], files(edit((fm) => { fm.connector.levels.enforced_by.none.held = "mostly"; })), problems({ field: "connector.levels.enforced_by.none", code: "invalid_level" })],
  ["check-default-level-invalid", ["check_levels"], files(edit((fm) => { fm.connector.levels.default = "Read-only"; })), problems({ field: "connector.levels.default", code: "invalid_default_level" })],
  ["check-levels-warn", ["check_levels", "check_warnings"], files(edit((fm) => {
    fm.connector.levels.enforced_by.none = { held: "partly", by: "the app's wrapper; an agent can still run the program by its path" };
    fm.connector.levels.enforced_by.read_only = { held: "nothing", by: "nothing today: words to the agent only" };
  })), { ...valid, warnings: [{ field: "connector.levels.enforced_by.none", code: "level_held_partly" }, { field: "connector.levels.enforced_by.read_only", code: "level_held_by_nothing" }] }],
  ["check-logo-permission-invalid", ["check_optional_fields"], files(edit((fm) => { fm.connector.logo = { permission: "yes" }; })), problems({ field: "connector.logo.permission", code: "invalid_permission" })],
  ["check-settings-invalid", ["check_settings"], files(edit((fm) => {
    fm.connector.settings = [{ id: "account", label: "Account" }, { id: "account", label: "Again" }, { id: "Org Name", label: "Organization" }, { id: "org" }];
  })), problems({ field: "connector.settings[1]", code: "invalid_setting" }, { field: "connector.settings[2]", code: "invalid_setting" }, { field: "connector.settings[3]", code: "invalid_setting" })],
  ["check-profile-not-a-map", ["check_optional_fields"], files(edit((fm) => { fm.connector.profile = ["docs"]; })), problems({ field: "connector.profile", code: "invalid_type" })],
];

// Secrets. The values are fake: zeros, and AWS's own documentation example key.
const FAKE_GH = "ghp_" + "0".repeat(36);
const secretAgreement = md(edit((fm) => { fm.connector.profile = { note: `example ${FAKE_GH}` }; }));
const secretLine = secretAgreement.split("\n").findIndex((l) => l.includes(FAKE_GH)) + 1;
checks.push(
  ["check-secret-value-in-agreement", ["check_secrets", "check_secret_value"], files(secretAgreement), problems({ file: "_agent/agreement.md", line: secretLine, code: "secret_value", detail: "github_token" })],
  ["check-secret-field-in-agreement", ["check_secrets", "check_secret_field"], files(edit((fm) => { fm.connector.profile = { API_Key: "abcd1234efgh5678" }; })), problems({ file: "_agent/agreement.md", field: "connector.profile.API_Key", code: "secret_field" })],
  ["check-secret-named-sentence-is-fine", ["check_secrets", "check_secret_field"], files(edit((fm) => { fm.connector.profile = { token: "the OAuth token, held by wrangler" }; })), valid],
  ["check-secret-in-skill", ["check_secrets", "check_skills_scanned"], files(base, { skills: [{ path: "_agent/skills/use-aws.md", text: "---\nname: use-aws\ndescription: Use when you need AWS.\n---\n\nexport AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\n" }] }), problems({ file: "_agent/skills/use-aws.md", line: 6, code: "secret_value", detail: "aws_access_key" })],
  ["check-secret-in-readme", ["check_secrets"], files(base, { readme_text: README + "\ncurl -H 'Authorization: token abcdefghijklmnop0123'\n" }), problems({ file: "README.md", line: 8, code: "secret_value", detail: "authorization" })],
  ["check-private-key", ["check_secrets", "check_secret_value"], files(base, { skills: [{ path: "_agent/skills/ssh.md", text: "-----BEGIN OPENSSH PRIVATE KEY-----\n" }] }), problems({ file: "_agent/skills/ssh.md", line: 1, code: "secret_value", detail: "private_key" })],
  ["check-placeholders-are-fine", ["check_secrets", "check_secret_value"], files(base, { skills: [{ path: "_agent/skills/api.md", text: "Never send `Authorization: Bearer …` or $TOKEN yourself.\n" }] }), valid],
);

const snap = (fm, extra = {}) => ({ pin: { root_node_id: ID, commit: "1".repeat(40) }, ...files(fm), ...extra });
const after = (fm, extra = {}) => ({ ...snap(fm, extra), pin: { root_node_id: extra.root_node_id ?? ID, commit: "2".repeat(40) } });
const compares = [
  ["compare-same", ["compare_same"], snap(base), after(base), { same_connector: true, changed: [], needs_yes: false }],
  ["compare-presentation", ["compare_presentation"], snap(base), after(edit((fm) => { fm.name = "Cloudflare (new)"; fm.summary = "Sites and Workers."; fm.connector.logo = { permission: "granted" }; }), { readme_text: README.replace("logo.png", "logo-2.png") }),
    { same_connector: true, changed: [{ field: "README.md#image", needs_yes: false }, { field: "connector.logo.permission", needs_yes: false }, { field: "name", needs_yes: false }, { field: "summary", needs_yes: false }], needs_yes: false }],
  ["compare-credential", ["compare_widens"], snap(base), after(edit((fm) => { fm.connector.credential.check[0].run = ["wrangler", "whoami"]; })),
    { same_connector: true, changed: [{ field: "connector.credential.check", needs_yes: true }], needs_yes: true }],
  ["compare-levels-narrower-still-asks", ["compare_widens", "compare_fail_closed"], snap(base), after(edit((fm) => { fm.connector.levels.default = "read_only"; })),
    { same_connector: true, changed: [{ field: "connector.levels.default", needs_yes: true }], needs_yes: true }],
  ["compare-skill-added", ["compare_widens", "compare_skills"], snap(base), after(base, { skills: [{ path: "_agent/skills/deploy-a-site.md", text: SKILL }] }),
    { same_connector: true, changed: [{ field: "_agent/skills/deploy-a-site.md", needs_yes: true }], needs_yes: true }],
  ["compare-skill-changed", ["compare_widens", "compare_skills"], snap(base, { skills: [{ path: "_agent/skills/deploy-a-site.md", text: SKILL }] }), after(base, { skills: [{ path: "_agent/skills/deploy-a-site.md", text: SKILL + "\nThen run `wrangler secret put`.\n" }] }),
    { same_connector: true, changed: [{ field: "_agent/skills/deploy-a-site.md", needs_yes: true }], needs_yes: true }],
  ["compare-profile-and-settings", ["compare_widens"], snap(base), after(edit((fm) => { fm.connector.profile = { hosts: ["api.cloudflare.com"] }; fm.connector.settings = [{ id: "account", label: "Account" }]; })),
    { same_connector: true, changed: [{ field: "connector.profile.hosts", needs_yes: true }, { field: "connector.settings", needs_yes: true }], needs_yes: true }],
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
  notes: "check_connector: `missing`, `problems` and `warnings` are compared as sets; a finding's keys are exactly those given. compare_connector_pins: `changed` is compared in order (code-unit order of `field`). No vector runs a program, opens a sign-in, or touches a network. The secret values in these vectors are fake (zeros, and AWS's documentation example key).",
  levels: ["none", "read_only", "read_and_change"],
  level_words: { none: "None", read_only: "Read-only", read_and_change: "Read and change" },
  name_max: 24,
  summary_max: 140,
  secret_value_min: 8,
  secret_keys: ["token", "secret", "password", "api_key", "apikey", "access_token", "refresh_token", "client_secret", "private_key"],
  secret_patterns: null,
  presentation_fields: ["name", "summary", "connector.maker", "connector.program", "connector.logo", "connector.logo.*", "README.md#*"],
  required_coverage: covered,
  vectors,
};
mkdirSync("conformance/connector", { recursive: true });
const { CONNECTOR_SECRET_PATTERNS } = await import(process.cwd() + "/dist/connector.js");
manifest.secret_patterns = CONNECTOR_SECRET_PATTERNS;
writeFileSync("conformance/connector/manifest.json", JSON.stringify(manifest, null, 2) + "\n");
console.log(vectors.length, "vectors;", covered.length, "coverage ids");
