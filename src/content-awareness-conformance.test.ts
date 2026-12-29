import { afterEach, describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { join, relative, sep } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import {
  assembleContentAwareness,
  assembleContentFocus,
  renderContentAwareness,
  renderContentFocus,
  type AssembleContentAwarenessOpts,
  type ContentAwarenessManifest,
  type ContentFocusManifest,
  type ContentFocusTreeEntry,
} from "./awareness.js";
import {
  assembleContentState,
  renderContentState,
  renderContentTail,
} from "./content-state.js";

interface VectorFiles {
  id: string;
  contract_source?: "foundation" | "agreement";
  files: Record<string, string>;
  directories?: string[];
  symlinks?: Record<string, string>;
  git_commits?: Array<{
    message: string;
    files: Record<string, string>;
  }>;
  /** Files written and staged after the last commit, left uncommitted. */
  git_staged?: Record<string, string>;
  /** Directories, relative to the vector root ("" is the root), made empty Git roots in order. */
  git_roots?: string[];
  /** Settings of the repository's own, made after the last commit. */
  git_settings?: Record<string, string>;
  /** Files written after that, neither staged nor committed. */
  git_edited?: Record<string, string>;
  last_sha_commit?: number;
  covers: string[];
}

interface Vector extends VectorFiles {
  /** Ambient position relative to the vector root; default the root. */
  target?: string;
  /** The caller's `agreementFullBytes`; default the protocol's. */
  agreement_full_bytes?: number;
  expected: {
    status: string;
    contract_source?: "foundation" | "agreement" | null;
    agreement_reference?: string;
    representations?: string[];
    excluded?: string | string[];
    issue_codes?: string[];
    /** Issue paths relative to the vector root. */
    issue_paths?: string[];
    /** The selected root relative to the vector root ("" is the root). */
    space_root?: string;
    /** Every contract entry's path relative to the vector root, in frame order. */
    contract_paths?: string[];
    /** Levels above the root left out, with paths relative to the vector root. */
    unreadable?: Array<{ path: string; code: string }>;
    /** Text the full render contains, with `$ROOT` replaced by the vector root. */
    render_includes?: string[];
    render_fixture?: string;
    placement_render_fixtures?: {
      head: string;
      tail: string;
    };
    state?: { dirty: boolean; undetermined: string[]; render_fixture: string };
    tail_composition?: {
      handles: string[];
      change: string;
      state_render_fixture: string;
      render_fixture: string;
    };
  };
}

interface FocusVector extends VectorFiles {
  /** Focus target relative to the vector root; default the root. */
  target?: string;
  /** Reference Agreement representation requested; default summary. */
  agreement?: "summary" | "full";
  expected: {
    status: string;
    kind?: "content-focus";
    contract_source?: "foundation" | "agreement" | null;
    contract_role?: "reference";
    representations?: string[];
    /** Ambient awareness of the same position: the own Agreement is unaffected. */
    ambient_representations?: string[];
    excluded?: string | string[];
    included?: string[];
    issue_codes?: string[];
    contract_count?: number;
    skill_count?: number;
    render_fixture?: string;
  };
}

const manifestPath = fileURLToPath(
  new URL("../conformance/awareness/manifest.json", import.meta.url),
);
const kit = JSON.parse(await fs.readFile(manifestPath, "utf-8")) as {
  format: string;
  required_coverage: string[];
  focus_required_coverage: string[];
  vectors: Vector[];
  focus_vectors: FocusVector[];
};
const made: string[] = [];

afterEach(async () => {
  await Promise.all(made.splice(0).map((path) => fs.rm(path, { recursive: true, force: true })));
});

async function writeVectorFiles(
  root: string,
  files: Record<string, string>,
): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    const absolute = join(root, path);
    await fs.mkdir(join(absolute, ".."), { recursive: true });
    await fs.writeFile(absolute, content, "utf-8");
  }
}

function hasGit(): boolean {
  return spawnSync("git", ["--version"], { encoding: "utf-8" }).status === 0;
}

function git(root: string, args: string[]): string {
  const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf-8" });
  if (result.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
  }
  return result.stdout.trim();
}

async function materialize(
  vector: VectorFiles,
): Promise<{ root: string; lastSha?: string }> {
  const created = await mkdtemp(join(tmpdir(), "awareness-vector-"));
  made.push(created);
  await writeVectorFiles(created, vector.files);
  for (const path of vector.directories ?? []) {
    await fs.mkdir(join(created, path), { recursive: true });
  }
  for (const [path, target] of Object.entries(vector.symlinks ?? {})) {
    const absolute = join(created, path);
    await fs.mkdir(join(absolute, ".."), { recursive: true });
    await fs.symlink(target, absolute);
  }
  for (const dir of vector.git_roots ?? []) {
    git(join(created, dir), ["init", "-q", "-b", "main"]);
  }

  const revisions: string[] = [];
  if (vector.git_commits?.length) {
    git(created, ["init", "-q", "-b", "main"]);
    git(created, ["config", "user.email", "conformance@example.com"]);
    git(created, ["config", "user.name", "Conformance"]);
    for (const commit of vector.git_commits) {
      await writeVectorFiles(created, commit.files);
      git(created, ["add", "."]);
      git(created, ["commit", "-q", "-m", commit.message]);
      revisions.push(git(created, ["rev-parse", "HEAD"]));
    }
    if (vector.git_staged) {
      await writeVectorFiles(created, vector.git_staged);
      git(created, ["add", "--", ...Object.keys(vector.git_staged)]);
    }
    for (const [key, value] of Object.entries(vector.git_settings ?? {})) git(created, ["config", key, value]);
    if (vector.git_edited) await writeVectorFiles(created, vector.git_edited);
  }

  const root = await fs.realpath(created);
  const baseline = vector.last_sha_commit;
  return {
    root,
    ...(baseline === undefined ? {} : { lastSha: revisions[baseline] }),
  };
}

async function readRenderFixture(name: string, root: string): Promise<string> {
  return (
    await fs.readFile(join(manifestPath, "..", name), "utf-8")
  ).trimEnd().replaceAll("$ROOT", root);
}

describe("Content awareness conformance manifest", () => {
  it("covers every required behavior", () => {
    const covered = new Set(kit.vectors.flatMap((vector) => vector.covers));
    const focusCovered = new Set(kit.focus_vectors.flatMap((vector) => vector.covers));
    expect(kit.format).toBe("ideaspaces-content-awareness/v1");
    for (const required of kit.required_coverage) expect(covered.has(required)).toBe(true);
    for (const required of kit.focus_required_coverage) {
      expect(focusCovered.has(required)).toBe(true);
    }
  });

  for (const vector of kit.vectors) {
    it(vector.id, async () => {
      if ((vector.git_commits?.length || vector.git_roots?.length) && !hasGit()) return;
      const { root, lastSha } = await materialize(vector);
      const rel = (path: string) => relative(root, path).split(sep).join("/");
      const opts: AssembleContentAwarenessOpts = {
        position: vector.target ? join(root, vector.target) : root,
        lastSha: lastSha ?? null,
        ...(vector.contract_source ? { contractSource: vector.contract_source } : {}),
        ...(vector.agreement_full_bytes !== undefined
          ? { agreementFullBytes: vector.agreement_full_bytes }
          : {}),
      };
      const result = await assembleContentAwareness(opts);
      expect(result?.status).toBe(vector.expected.status);
      if (!result || result.status !== "ok") {
        if (result?.status === "contract_invalid" && vector.expected.issue_codes) {
          expect(result.issues?.map((issue) => issue.code)).toEqual(
            vector.expected.issue_codes,
          );
        }
        if (result?.status === "contract_invalid" && vector.expected.issue_paths) {
          expect(result.issues?.map((issue) => rel(issue.path))).toEqual(
            vector.expected.issue_paths,
          );
        }
        return;
      }
      if (vector.expected.space_root !== undefined) {
        expect(rel(result.spaceRoot)).toBe(vector.expected.space_root);
      }
      if (vector.expected.contract_paths) {
        expect(result.contract.map((entry) => rel(entry.path))).toEqual(
          vector.expected.contract_paths,
        );
      }
      if (vector.expected.unreadable) {
        expect(
          result.unreadable.map((level) => ({ path: rel(level.path), code: level.code })),
        ).toEqual(vector.expected.unreadable);
      }
      for (const text of vector.expected.render_includes ?? []) {
        expect(renderContentAwareness(result)).toContain(text.replaceAll("$ROOT", root));
      }

      expect(result.contractSource).toBe(vector.expected.contract_source);
      if (vector.expected.agreement_reference !== undefined) {
        expect(result.agreementReference).toBe(vector.expected.agreement_reference);
      }
      if (vector.expected.representations) {
        expect(result.contract.map((entry) => entry.representation)).toEqual(
          vector.expected.representations,
        );
      }
      for (const marker of [vector.expected.excluded ?? []].flat()) {
        expect(JSON.stringify(result)).not.toContain(marker);
        expect(renderContentAwareness(result)).not.toContain(marker);
      }
      if (vector.expected.render_fixture) {
        expect(renderContentAwareness(result)).toBe(
          await readRenderFixture(vector.expected.render_fixture, root),
        );
      }
      if (vector.expected.placement_render_fixtures) {
        const head = renderContentAwareness(result, { placement: "head" });
        const tail = renderContentAwareness(result, { placement: "tail" });
        expect(head).toBe(
          await readRenderFixture(vector.expected.placement_render_fixtures.head, root),
        );
        expect(tail).toBe(
          await readRenderFixture(vector.expected.placement_render_fixtures.tail, root),
        );
        expect(renderContentAwareness(result)).toBe(`${head}\n\n${tail}`);
      }
      if (vector.expected.state) {
        const { dirty, undetermined, render_fixture } = vector.expected.state;
        const state = await assembleContentState(root);
        expect(state.git).toMatchObject({ dirty, undetermined });
        expect(renderContentState(state)).toBe(await readRenderFixture(render_fixture, root));
      }
      if (vector.expected.tail_composition) {
        const spec = vector.expected.tail_composition;
        const state = await assembleContentState(root);
        expect(state.placement).toBe("tail");
        expect(renderContentState(state)).toBe(
          await readRenderFixture(spec.state_render_fixture, root),
        );
        const composed = renderContentTail(result, {
          state,
          handles: spec.handles,
          change: spec.change,
        });
        expect(composed).toBe(await readRenderFixture(spec.render_fixture, root));
        // Deterministic, State supersedes the compact Git line, Change is last.
        expect(
          renderContentTail(result, { state, handles: spec.handles, change: spec.change }),
        ).toBe(composed);
        expect(composed).not.toContain("Git: branch");
        expect(composed.endsWith(spec.change)).toBe(true);
        expect(renderContentTail(result)).toBe(
          renderContentAwareness(result, { placement: "tail" }),
        );
      }
      expectExactRevisionsAndPlacements(result);
    });
  }

  for (const vector of kit.focus_vectors) {
    it(`focus: ${vector.id}`, async () => {
      const { root } = await materialize(vector);
      const focusOpts = {
        position: vector.target ? join(root, vector.target) : root,
        ...(vector.contract_source ? { contractSource: vector.contract_source } : {}),
        ...(vector.agreement ? { agreement: vector.agreement } : {}),
      };
      const result = await assembleContentFocus(focusOpts);
      expect(result?.status).toBe(vector.expected.status);
      expect(result?.kind).toBe(vector.expected.kind);
      if (!result || result.status !== "ok") {
        if (result?.status === "contract_invalid" && vector.expected.issue_codes) {
          expect(result.issues?.map((issue) => issue.code)).toEqual(
            vector.expected.issue_codes,
          );
        }
        return;
      }

      expect(result.contractSource).toBe(vector.expected.contract_source);
      expect(result.contractRole).toBe(vector.expected.contract_role);
      if (vector.expected.representations) {
        expect(result.contract.map((entry) => entry.representation)).toEqual(
          vector.expected.representations,
        );
      }
      const serialized = JSON.stringify(result);
      for (const marker of [vector.expected.excluded ?? []].flat()) {
        expect(serialized).not.toContain(marker);
      }
      for (const marker of vector.expected.included ?? []) {
        expect(serialized).toContain(marker);
      }
      if (vector.expected.ambient_representations) {
        const ambient = await assembleContentAwareness({
          position: focusOpts.position,
          lastSha: null,
          ...(vector.contract_source ? { contractSource: vector.contract_source } : {}),
        });
        expect(ambient?.status).toBe("ok");
        if (ambient?.status === "ok") {
          expect(ambient.contract.map((entry) => entry.representation)).toEqual(
            vector.expected.ambient_representations,
          );
        }
      }
      if (vector.expected.contract_count !== undefined) {
        expect(result.contract).toHaveLength(vector.expected.contract_count);
      }
      if (vector.expected.skill_count !== undefined) {
        expect(result.skills).toHaveLength(vector.expected.skill_count);
      }
      expectFocusPlacements(result);
      if (vector.expected.render_fixture) {
        const expected = await readRenderFixture(
          vector.expected.render_fixture,
          root,
        );
        expect(renderContentFocus(result)).toBe(expected);
        const repeated = await assembleContentFocus(focusOpts);
        expect(repeated?.status).toBe("ok");
        expect(renderContentFocus(repeated!)).toBe(expected);
      }
    });
  }

  it("loads the public Agreement fixture and its three skills", async () => {
    const root = fileURLToPath(
      new URL("../conformance/reference-agreement", import.meta.url),
    );
    const result = await assembleContentAwareness({
      position: root,
      contractSource: "agreement",
      lastSha: null,
    });
    expect(result?.status).toBe("ok");
    if (!result || result.status !== "ok") return;

    expect(result.contract).toMatchObject([
      { name: "agreement", representation: "full" },
      { name: "purpose", representation: "full" },
    ]);
    expect(result.contract[0]?.content).toContain("AGREEMENT_FULL_SENTINEL");
    expect(result.contract[1]?.content).toContain("DECLARED_FULL_SENTINEL");
    expect(result.agreementReference).toBe("convention:repo:n_3226f849f85239cb3b996ae0");
    expect(result.skills.map((skill) => skill.name)).toEqual([
      "ask",
      "close-context",
      "reach-agreement",
    ]);
  });
});

function expectFocusPlacements(result: ContentFocusManifest): void {
  expect(result.position.placement).toBe("history");
  if (result.tree) {
    expect(result.tree.placement).toBe("history");
    expectTreeHistory(result.tree.entries);
  }
  for (const entry of result.contract) expect(entry.placement).toBe("history");
  for (const skill of result.skills) expect(skill.placement).toBe("history");
}

function expectTreeHistory(entries: ContentFocusTreeEntry[]): void {
  for (const entry of entries) {
    expect(entry.placement).toBe("history");
    expectTreeHistory(entry.children ?? []);
  }
}

function expectExactRevisionsAndPlacements(result: ContentAwarenessManifest): void {
  for (const entry of result.contract) {
    expect(entry.revision).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(entry.placement).toBe("head");
  }
  for (const skill of result.skills) expect(skill.placement).toBe("head");
  expect(result.position.placement).toBe("head");
  if (result.tree) expect(result.tree.placement).toBe("head");
  if (result.activity) expect(result.activity.placement).toBe("tail");
  if (result.git) expect(result.git.placement).toBe("tail");
  for (const signal of result.staleDocs) expect(signal.placement).toBe("tail");
}
