import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  CONNECTOR_LEVELS,
  CONNECTOR_LEVEL_WORDS,
  CONNECTOR_NAME_MAX,
  CONNECTOR_SECRET_KEYS,
  CONNECTOR_SECRET_PATTERNS,
  CONNECTOR_SECRET_VALUE_MIN,
  CONNECTOR_SUMMARY_MAX,
  checkConnector,
  compareConnectorPins,
  readConnector,
  type ConnectorCheck,
  type ConnectorFilesInput,
  type ConnectorFinding,
  type ConnectorPinComparison,
  type ConnectorSnapshot,
} from "./connector.js";
import * as root from "./index.js";

type Vector =
  | { id: string; operation: "check_connector"; covers: string[]; input: ConnectorFilesInput; expected: ConnectorCheck }
  | {
      id: string;
      operation: "compare_connector_pins";
      covers: string[];
      input: { before: ConnectorSnapshot; after: ConnectorSnapshot };
      expected: ConnectorPinComparison;
    };

const manifest = JSON.parse(
  readFileSync(new URL("../conformance/connector/manifest.json", import.meta.url), "utf-8"),
) as {
  format: string;
  levels: string[];
  level_words: Record<string, string>;
  name_max: number;
  summary_max: number;
  secret_value_min: number;
  secret_keys: string[];
  secret_patterns: Array<{ id: string; pattern: string }>;
  required_coverage: string[];
  vectors: Vector[];
};

const key = (f: ConnectorFinding): string => JSON.stringify(Object.entries(f).sort(([a], [b]) => (a < b ? -1 : 1)));
const asSet = (list: ConnectorFinding[]): string[] => list.map(key).sort();

describe("connector kind: the manifest", () => {
  it("is the v1 format and its constants are the library's", () => {
    expect(manifest.format).toBe("ideaspaces-connector/v1");
    expect(manifest.levels).toEqual([...CONNECTOR_LEVELS]);
    expect(manifest.level_words).toEqual(CONNECTOR_LEVEL_WORDS);
    expect(manifest.name_max).toBe(CONNECTOR_NAME_MAX);
    expect(manifest.summary_max).toBe(CONNECTOR_SUMMARY_MAX);
    expect(manifest.secret_value_min).toBe(CONNECTOR_SECRET_VALUE_MIN);
    expect(manifest.secret_keys).toEqual([...CONNECTOR_SECRET_KEYS]);
    expect(manifest.secret_patterns).toEqual(CONNECTOR_SECRET_PATTERNS);
  });

  it("covers every required id", () => {
    const covered = new Set(manifest.vectors.flatMap((v) => v.covers));
    for (const id of manifest.required_coverage) expect(covered, id).toContain(id);
  });

  it("is exported from the package root", () => {
    expect(root.checkConnector).toBe(checkConnector);
    expect(root.compareConnectorPins).toBe(compareConnectorPins);
    expect(root.readConnector).toBe(readConnector);
  });
});

describe("connector kind: vectors", () => {
  for (const vector of manifest.vectors) {
    it(vector.id, () => {
      if (vector.operation === "check_connector") {
        const got = checkConnector(vector.input);
        expect(got.connector).toBe(vector.expected.connector);
        expect(got.ready).toBe(vector.expected.ready);
        expect([...got.missing].sort()).toEqual([...vector.expected.missing].sort());
        expect(asSet(got.problems)).toEqual(asSet(vector.expected.problems));
        expect(asSet(got.warnings)).toEqual(asSet(vector.expected.warnings));
      } else {
        expect(compareConnectorPins(vector.input.before, vector.input.after)).toEqual(vector.expected);
      }
    });
  }
});

describe("connector kind: secrets are named, never repeated", () => {
  it("a finding carries no part of the value", () => {
    const fake = "ghp_" + "0".repeat(36);
    const valid = manifest.vectors.find((v) => v.id === "check-valid") as Extract<Vector, { operation: "check_connector" }>;
    const got = checkConnector({ ...valid.input, skills: [{ path: "_agent/skills/x.md", text: `token: ${fake}\n` }] });
    expect(got.ready).toBe(false);
    expect(JSON.stringify(got)).not.toContain(fake);
    expect(JSON.stringify(got)).not.toContain("0".repeat(36));
  });
});

describe("connector kind: reading a local repository", () => {
  const temporary: string[] = [];
  afterEach(async () => {
    await Promise.all(temporary.splice(0).map((path) => rm(path, { recursive: true, force: true })));
  });

  async function tree(files: Record<string, string | Buffer>): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), "is-connector-"));
    temporary.push(dir);
    for (const [path, content] of Object.entries(files)) {
      await mkdir(dirname(join(dir, path)), { recursive: true });
      await writeFile(join(dir, path), content);
    }
    return dir;
  }

  const valid = manifest.vectors.find((v) => v.id === "check-valid-with-skill") as Extract<
    Vector,
    { operation: "check_connector" }
  >;
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");

  it("reads the Agreement, the README's image and the skills, and finds it ready", async () => {
    const dir = await tree({
      "_agent/agreement.md": valid.input.agreement_text as string,
      "README.md": valid.input.readme_text as string,
      "_assets/logo.png": png,
      "_agent/skills/deploy-a-site.md": valid.input.skills![0].text,
    });
    expect(await readConnector(dir)).toEqual({ connector: true, ready: true, missing: [], problems: [], warnings: [] });
  });

  it("names the missing logo when the image file isn't there", async () => {
    const dir = await tree({
      "_agent/agreement.md": valid.input.agreement_text as string,
      "README.md": valid.input.readme_text as string,
    });
    const got = await readConnector(dir);
    expect(got.ready).toBe(false);
    expect(got.problems).toEqual([{ file: "README.md", field: "image", code: "image_problem", detail: "missing" }]);
  });

  it("a folder that is not a connector is not one", async () => {
    const dir = await tree({ "README.md": "# Notes\n" });
    expect(await readConnector(dir)).toEqual({ connector: false, ready: false, missing: [], problems: [], warnings: [] });
  });
});
