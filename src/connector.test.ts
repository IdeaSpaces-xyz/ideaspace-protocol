import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkConnector,
  compareConnectorPins,
  KIND_VERSION,
  placeToSay,
  readInstallDeclaration,
  readOwnLoginDeclaration,
  readStatusDeclaration,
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
      } else if (v.operation === "place_to_say") {
        expect(placeToSay(v.input.places, v.input.told)).toBe(v.expected);
      } else if (v.operation === "compare_connector_pins") {
        expect(compareConnectorPins(v.input.before, v.input.after)).toEqual(v.expected);
      } else {
        throw new Error(`unknown operation ${v.operation}`);
      }
    });
  }
});

describe("the hole declarations", () => {
  it("reads an npm lockfile as well as pnpm's, and nothing else", () => {
    const decl = {
      hole: "npm_official", package: "@brave/brave-search-mcp-server",
      publisher: { repository: "https://github.com/brave/brave-search-mcp-server", owner_id: 1, repository_id: 2, workflow: ".github/workflows/release.yml", ref: "refs/heads/main" },
      lockfile: { path: "package-lock.json", importer: "", format: "npm" },
      run: { entry: "node_modules/@brave/brave-search-mcp-server/dist/index.js" },
    };
    expect(readInstallDeclaration(decl)).not.toBeNull();
    expect(readInstallDeclaration({ ...decl, lockfile: { ...decl.lockfile, format: "yarn" } })).toBeNull();
    expect(readInstallDeclaration({ ...decl, lockfile: { ...decl.lockfile, path: "../package-lock.json" } })).toBeNull();
    expect(readInstallDeclaration({ ...decl, publisher: { ...decl.publisher, owner_id: "brave" } })).toBeNull();
  });
  it("types a status answer and refuses a shell, a nested key and an exit of 0 as not connected", () => {
    expect(readStatusDeclaration({ argv: ["whoami", "--json"], not_connected: { exit: 1, json: { loggedIn: false } }, as: "email" }))
      .toEqual({ argv: ["whoami", "--json"], not_connected: { exit: 1, json: { loggedIn: false } }, as: "email" });
    for (const bad of [{ argv: ["a b"] }, { argv: [] }, { argv: ["x"], as: "user.email" }, { argv: ["x"], not_connected: { exit: 0, json: { a: 1 } } }, { argv: ["x"], not_connected: { exit: 1, json: { a: { b: 1 } } } }])
      expect(readStatusDeclaration(bad), JSON.stringify(bad)).toBeNull();
  });
  it("offers only plain-flag options of an own login, and keeps only plain host names", () => {
    const d = readOwnLoginDeclaration({ hole: "own_login", login: ["login"], hosts: ["dash.example.com", "https://x", "a"], options: [{ id: "k", flag: "--k", label: "K" }, { id: "s", flag: "--scopes a b", label: "S" }] });
    expect(d).toEqual({ login: ["login"], options: [{ id: "k", flag: "--k", label: "K", default: false }], hosts: ["dash.example.com"], skipped: ["s"] });
  });
  it("is exported from the package root", () => {
    expect(protocol.checkConnector).toBe(checkConnector);
    expect(protocol.CONNECTOR_KIND_VERSION).toBe(KIND_VERSION);
  });
});
