import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildRefMatches,
  checkConnector,
  compareConnectorPins,
  KIND_VERSION,
  placeToSay,
  GET_MODES,
  KEEPER_OF,
  KEY_GOES_TO,
  LOGO_FILE_PATTERN,
  MCP_SERVER_RESERVED,
  MODES_READ,
  MOVES_ALONE,
  OWN_RESERVED,
  readGetDeclaration,
  readRunDeclaration,
  readSignInDeclaration,
  readSignInDeclarations,
  readStatusDeclaration,
  RUN_MODES,
  SIGN_IN_MODES,
  yesCovers,
  type Finding,
} from "./connector.js";
import * as protocol from "./index.js";

const read = (relative: string) => JSON.parse(readFileSync(new URL(relative, import.meta.url), "utf-8"));
const manifest = read("../conformance/connector/manifest.json");
const vectors = read(`../conformance/connector/${manifest.check_vectors}`);
const asSet = (findings: Finding[]) => findings.map((f) => JSON.stringify(f, Object.keys(f).sort())).sort();

describe("the Connector kind's vectors (conformance/connector)", () => {
  it("covers everything the manifest requires, and names the kind version this module reads", () => {
    const covered = new Set(vectors.vectors.flatMap((v: { covers: string[] }) => v.covers));
    expect(manifest.required_coverage.filter((c: string) => !covered.has(c))).toEqual([]);
    expect(manifest.kind_version).toBe(KIND_VERSION);
    expect(vectors.kind_version).toBe(KIND_VERSION);
    expect(vectors.hole_modes).toEqual({ get: GET_MODES, sign_in: SIGN_IN_MODES, run: RUN_MODES });
    expect(vectors.modes_read).toEqual(MODES_READ);
    expect(manifest.operations).toEqual([...new Set(vectors.vectors.map((v: { operation: string }) => v.operation))].sort());
    expect(vectors.own_reserved).toEqual(OWN_RESERVED);
    expect(vectors.mcp_server_reserved).toEqual(MCP_SERVER_RESERVED);
    expect(vectors.keeper_of).toEqual(KEEPER_OF);
    expect(vectors.key_goes_to).toBe(KEY_GOES_TO);
    expect(vectors.moves_alone).toEqual(MOVES_ALONE);
    expect(vectors.logo_file_pattern).toBe(LOGO_FILE_PATTERN);
  });

  for (const v of vectors.vectors) {
    it(`${v.operation}: ${v.id}`, () => {
      if (v.operation === "check_connector") {
        const got = checkConnector(v.input);
        expect(got.connector).toBe(v.expected.connector);
        expect(got.ready).toBe(v.expected.ready);
        expect([...got.missing].sort()).toEqual([...v.expected.missing].sort());
        expect(asSet(got.problems)).toEqual(asSet(v.expected.problems));
        expect(asSet(got.warnings)).toEqual(asSet(v.expected.warnings));
        if ("kind_version" in v.expected) expect(got.kind_version).toEqual(v.expected.kind_version);
        if ("holes" in v.expected) expect(got.holes).toEqual(v.expected.holes);
        if ("not_read" in v.expected) expect(got.not_read).toEqual(v.expected.not_read);
      } else if (v.operation === "place_to_say") {
        expect(placeToSay(v.input.places, v.input.told)).toBe(v.expected);
      } else if (v.operation === "compare_connector_pins") {
        expect(compareConnectorPins(v.input.before, v.input.after)).toEqual(v.expected);
      } else if (v.operation === "build_ref_matches") {
        expect(buildRefMatches(v.input.declared, v.input.ref, v.input.version)).toBe(v.expected);
      } else if (v.operation === "yes_covers") {
        expect(yesCovers(v.input.kept, v.input.now)).toEqual(v.expected);
      } else {
        throw new Error(`unknown operation ${v.operation}`);
      }
    });
  }
});

describe("what a host acts on: get, sign_in, run", () => {
  it("reads an npm lockfile as well as pnpm's, and nothing else", () => {
    const decl = {
      mode: "npm", package: "@example/notes-server",
      publisher: { repository: "https://github.com/example/notes-server", owner_id: 1, repository_id: 2, workflow: ".github/workflows/release.yml", ref: "refs/heads/main" },
      lockfile: { path: "package-lock.json", importer: "", format: "npm" },
      run: { entry: "node_modules/@example/notes-server/dist/index.js" },
    };
    expect(readGetDeclaration(decl)).not.toBeNull();
    expect(readGetDeclaration({ ...decl, lockfile: { ...decl.lockfile, format: "yarn" } })).toBeNull();
    expect(readGetDeclaration({ ...decl, lockfile: { ...decl.lockfile, path: "../package-lock.json" } })).toBeNull();
    expect(readGetDeclaration({ ...decl, publisher: { ...decl.publisher, owner_id: "example" } })).toBeNull();
  });
  it("types a status answer and refuses a shell, a nested key and a field named like a secret", () => {
    expect(readStatusDeclaration({ argv: ["whoami", "--json"], not_connected: { exit: 1, json: { loggedIn: false } }, as: "email" }))
      .toEqual({ argv: ["whoami", "--json"], not_connected: { exit: 1, json: { loggedIn: false } }, as: "email" });
    for (const bad of [{ argv: ["a b"] }, { argv: [] }, { argv: ["x"], as: "user.email" }, { argv: ["x"], as: "access_token" }, { argv: ["x"], as: "apiKey" }, { argv: ["x"], not_connected: { exit: 256, json: { a: 1 } } }, { argv: ["x"], not_connected: { exit: 1, json: { a: { b: 1 } } } }])
      expect(readStatusDeclaration(bad), JSON.stringify(bad)).toBeNull();
  });
  it("offers only plain-flag options of an own login, and keeps only plain host names", () => {
    const d = readSignInDeclaration({ id: "account", mode: "own", login: ["login"], hosts: ["dash.example.com", "https://x", "a"], options: [{ id: "k", flag: "--k", label: "K" }, { id: "s", flag: "--scopes a b", label: "S" }] });
    expect(d).toEqual({ id: "account", mode: "own", login: ["login"], options: [{ id: "k", flag: "--k", label: "K", default: false }], hosts: ["dash.example.com"], skipped: ["s"] });
  });
  it("reads no other mode, and none by an earlier name", () => {
    for (const mode of [...GET_MODES.filter((m) => m !== "npm"), "npm_official", undefined]) expect(readGetDeclaration({ mode, package: "x" })).toBeNull();
    for (const mode of ["key", "browser", "own_login", undefined]) expect(readSignInDeclaration({ id: "a", mode, login: ["login"] })).toBeNull();
    for (const mode of ["serve", "model", undefined]) expect(readRunDeclaration({ mode })).toBeNull();
  });
  it("never reads an own sign-in as usable without the reserved setting it asks for", () => {
    const own = { id: "account", mode: "own", login: ["login"] };
    expect(readSignInDeclaration(own)).not.toBeNull();
    for (const k of OWN_RESERVED) expect(readSignInDeclaration({ ...own, [k]: true }), k).toBeNull();
  });
  it("reads a key by what to ask for and the variable the program reads, and keeps nothing else", () => {
    const key = { id: "api_key", mode: "key", label: "Example API key", env: "EXAMPLE_API_KEY" };
    expect(readSignInDeclaration({ ...key, value: "never", default: "never" })).toEqual(key);
    expect(readSignInDeclaration({ ...key, help: "In your dashboard.", where_to_get: "https://example.com/keys", shape: "\\S{16,}" })).toEqual({ ...key, help: "In your dashboard.", where_to_get: "https://example.com/keys", shape: "\\S{16,}" });
    for (const bad of [{ env: "A B" }, { env: "1A" }, { env: undefined }, { label: "" }, { label: "two\nlines" }, { label: "\u001b[2J" }, { label: "x".repeat(81) }, { where_to_get: "http://example.com" }, { where_to_get: "https://a:b@example.com" }, { shape: "a)|(.*" }, { shape: "x".repeat(201) }, { help: 1 }])
      expect(readSignInDeclaration({ ...key, ...bad }), JSON.stringify(bad)).toBeNull();
  });
  it("reads the usable sign-ins of a list, the first of two with one id, and a map as none", () => {
    const own = (id: string, login: string) => ({ id, mode: "own", login: [login] });
    expect(readSignInDeclarations([own("a", "one"), own("a", "two"), { id: "k", mode: "key" }, own("b", "three")]).map((d) => [d.id, d.mode === "own" && d.login[0]])).toEqual([["a", "one"], ["b", "three"]]);
    expect(readSignInDeclarations([{ ...own("a", "one"), login: ["/bin/sh"] }, own("a", "two")])).toEqual([]);
    expect(readSignInDeclarations(own("a", "one"))).toEqual([]);
  });
  it("reads an mcp_server with plain arguments or none, and not one its service runs", () => {
    expect(readRunDeclaration({ mode: "mcp_server" })).toEqual({ mode: "mcp_server", args: [] });
    expect(readRunDeclaration({ mode: "mcp_server", args: ["--transport", "stdio"], status: { argv: ["x"] } })).toEqual({ mode: "mcp_server", args: ["--transport", "stdio"] });
    for (const bad of [{ args: [] }, { args: "stdio" }, { args: ["../x"] }, { args: ["a b"] }, { url: "https://mcp.example.com/" }]) expect(readRunDeclaration({ mode: "mcp_server", ...bad }), JSON.stringify(bad)).toBeNull();
  });
  it("reads a cli with or without a status, and Git as the only program that signs in through it", () => {
    expect(readRunDeclaration({ mode: "cli" })).toEqual({ mode: "cli" });
    expect(readRunDeclaration({ mode: "cli", status: { argv: ["whoami"] }, credential_helper_for: "git" })).toEqual({ mode: "cli", status: { argv: ["whoami"] }, credential_helper_for: "git" });
    expect(readRunDeclaration({ mode: "cli", status: { argv: ["a b"] } })).toBeNull();
    expect(readRunDeclaration({ mode: "cli", credential_helper_for: "ssh" })).toBeNull();
  });
  it("is exported from the package root", () => {
    expect(protocol.checkConnector).toBe(checkConnector);
    expect(protocol.CONNECTOR_KIND_VERSION).toBe(KIND_VERSION);
  });
});
