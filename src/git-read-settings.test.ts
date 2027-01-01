// Every read starts Git with the same settings, so every folder is read the same way.
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gitState, lastCommitTime, pathRevision, pathStatus, recentActivity, stagedIdeaspacePaths } from "./git.js";
import { commitPaths, nodeLocalEffectFileSystem } from "./local-effects-runtime.js";
import type { LocalGitRunner } from "./local-effects.js";

const usable = process.platform !== "win32" && spawnSync("git", ["--version"]).status === 0;

let tmp: string;
let dir: string;
let marker: string;
let program: string;

const run = (cwd: string, ...args: string[]) => spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
function git(cwd: string, ...args: string[]): string {
  const result = run(cwd, ...args);
  if (result.status !== 0) throw new Error(result.stderr || `git ${args.join(" ")} failed`);
  return result.stdout.trim();
}
/** What a surface gives for its writes: plain Git. */
const commitRunner: LocalGitRunner = async (root, args) => {
  const result = run(root, ...args);
  return { ok: result.status === 0, stdout: result.stdout, stderr: result.stderr, code: result.status };
};
/** Whether the folder's own program ran since this was last asked. */
function marked(): boolean {
  const was = existsSync(marker);
  rmSync(marker, { force: true });
  return was;
}
/** The files look older than the index says, as after an unpacking. */
function stale(): void {
  const at = new Date(Date.now() - 86_400_000 * (1 + Math.random()));
  for (const file of git(dir, "ls-files").split("\n")) utimesSync(join(dir, file), at, at);
  marked();
}

beforeEach(() => {
  tmp = realpathSync(mkdtempSync(join(tmpdir(), "is-read-settings-")));
  dir = join(tmp, "folder");
  marker = join(tmp, "marker");
  program = join(tmp, "program.sh");
  writeFileSync(program, `#!/bin/sh\necho ran >> "${marker}"\nexit 1\n`);
  chmodSync(program, 0o755);
  mkdirSync(dir);
  if (!usable) return;
  git(dir, "init", "-q", "-b", "main");
  git(dir, "config", "user.name", "Test");
  git(dir, "config", "user.email", "test@example.com");
  writeFileSync(join(dir, "note.md"), "# Note\n");
  git(dir, "add", ".");
  git(dir, "commit", "-q", "-m", "initial");
});
afterEach(() => rmSync(tmp, { recursive: true, force: true }));

/** Git goes by the language it runs in, so these rows set it themselves. Where a machine doesn't have one, Git takes `C`. */
const LANGUAGES = process.platform === "darwin" ? ["C", "en_US.UTF-8", "ja_JP.SJIS"] : ["C", "C.UTF-8", "en_US.UTF-8"];
const inEach = <T extends string>(kinds: readonly T[]) => LANGUAGES.flatMap((language) => kinds.map((kind) => [language, kind] as const));

const unchanged = { exists: true, inIndex: false, modified: false, inTracked: true };

describe.skipIf(!usable)("a folder with settings of its own", () => {
  beforeEach(() => {
    git(dir, "config", "core.fsmonitor", program);
    git(dir, "status", "--porcelain");
    marked();
  });

  it("the control: plain Git uses them, for one file and for the folder", () => {
    run(dir, "diff", "--quiet", "--", "note.md");
    expect(marked()).toBe(true);
    git(dir, "status", "--porcelain");
    expect(marked()).toBe(true);
  });
  it("one file's state is read without them", async () => {
    expect(await pathStatus("note.md", dir)).toMatchObject(unchanged);
    writeFileSync(join(dir, "note.md"), "# Changed\n");
    expect(await pathStatus("note.md", dir)).toMatchObject({ ...unchanged, modified: true });
    expect(marked()).toBe(false);
  });
  it("the folder's state is read without them", async () => {
    expect(await gitState(dir)).toMatchObject({ repoRoot: dir, branch: "main", dirty: false });
    writeFileSync(join(dir, "note.md"), "# Changed\n");
    writeFileSync(join(dir, "new.md"), "# New\n");
    expect(await gitState(dir)).toMatchObject({ dirty: true, untrackedInTrackedDirs: ["new.md"] });
    expect(marked()).toBe(false);
  });
  it("what is staged is read without them", async () => {
    writeFileSync(join(dir, "note.md"), "# Changed\n");
    git(dir, "add", "note.md");
    marked();
    expect(await stagedIdeaspacePaths(dir)).toEqual(["note.md"]);
    expect(marked()).toBe(false);
  });
});

/** From 2.54 a folder's settings can name a step themselves. Older Git doesn't know them, so the rows would show nothing. */
const named = usable && (() => {
  const [major, minor] = (spawnSync("git", ["--version"], { encoding: "utf8" }).stdout.match(/\d+/g) ?? []).map(Number);
  return major > 2 || (major === 2 && minor >= 54);
})();

describe.skipIf(!named)("a folder whose settings name a step", () => {
  beforeEach(() => {
    git(dir, "config", "hook.own=one.command", program);
    git(dir, "config", "hook.own=one.event", "post-index-change");
    git(dir, "config", "--add", "hook.own=one.event", "reference-transaction");
    stale();
  });

  it("the control: plain Git runs it", () => {
    git(dir, "status", "--porcelain");
    expect(marked()).toBe(true);
  });
  it("one file and the folder are read without it, beside the caller's own settings", async () => {
    vi.stubEnv("GIT_CONFIG_COUNT", "1");
    vi.stubEnv("GIT_CONFIG_KEY_0", "core.quotePath");
    vi.stubEnv("GIT_CONFIG_VALUE_0", "false");
    try {
      expect(await pathStatus("note.md", dir)).toMatchObject(unchanged);
      expect(marked()).toBe(false);
      stale();
      expect(await gitState(dir)).toMatchObject({ dirty: false });
      expect(marked()).toBe(false);
      stale();
      expect(await stagedIdeaspacePaths(dir)).toEqual([]);
      expect(marked()).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe.skipIf(!usable).each(["clean", "process"] as const)("a folder whose own settings name a filter (%s)", (kind) => {
  let own: string;
  let before: string | undefined;
  beforeEach(() => {
    before = process.env.GIT_CONFIG_GLOBAL;
    process.env.GIT_CONFIG_GLOBAL = join(tmp, "global");
    writeFileSync(join(tmp, "global"), "");
    // A filter that keeps the file in another form, as one that encrypts does.
    own = join(tmp, "own.sh");
    writeFileSync(own, `#!/bin/sh\necho ran >> "${marker}"\n${kind === "clean" ? "sed s/plain/kept/" : "exit 1"}\n`);
    chmodSync(own, 0o755);
    writeFileSync(join(dir, "other.md"), "# Other\n");
    writeFileSync(join(dir, "with.md"), "plain 1\n");
    git(dir, "add", ".");
    git(dir, "commit", "-q", "-m", "more");
    writeFileSync(join(dir, ".git", "info", "attributes"), "with.md filter=own=one\n");
    git(dir, "config", `filter.own=one.${kind}`, own);
    stale();
  });
  afterEach(() => {
    if (before === undefined) delete process.env.GIT_CONFIG_GLOBAL;
    else process.env.GIT_CONFIG_GLOBAL = before;
  });

  // The same size, so Git has to compare what the file holds.
  it("the control: plain Git runs it, for one file and for the folder", () => {
    run(dir, "diff", "--quiet", "--", "with.md");
    expect(marked()).toBe(true);
    stale();
    run(dir, "status", "--porcelain");
    expect(marked()).toBe(true);
  });
  it("the folder's state is read without it, and a file with it is never called changed or unchanged", async () => {
    writeFileSync(join(dir, "with.md"), "plain 2\n");
    marked();
    const index = readFileSync(join(dir, ".git", "index"));
    const state = await gitState(dir);
    expect(marked()).toBe(false);
    expect(state).toMatchObject({ dirty: false, undetermined: ["with.md"] });
    writeFileSync(join(dir, "other.md"), "# Changed\n");
    expect(await gitState(dir)).toMatchObject({ dirty: true, undetermined: ["with.md"] });
    expect(await stagedIdeaspacePaths(dir)).toEqual([]);
    expect(marked()).toBe(false);
    expect(readFileSync(join(dir, ".git", "index")).equals(index)).toBe(true);
  });
  it("what is staged or gone is still said, and a folder with nothing to tell says nothing", async () => {
    expect(await gitState(dir)).not.toHaveProperty("undetermined");
    rmSync(join(dir, "with.md"));
    const state = await gitState(dir);
    expect(state.dirty).toBe(true);
    expect(state).not.toHaveProperty("undetermined");
    git(dir, "add", "-A");
    expect((await gitState(dir)).dirty).toBe(true);
    expect(marked()).toBe(false);
  });
  it("one file's comparison is made without it, and its index entry stays as it was", async () => {
    writeFileSync(join(dir, "with.md"), "plain 2\n");
    const index = readFileSync(join(dir, ".git", "index"));
    marked();
    expect(await pathStatus("with.md", dir)).toMatchObject({
      inIndex: false, modified: false, undetermined: true, inTracked: true,
      // Some Git gives no id at all when a process stops before it answers.
      ...(kind === "clean" ? { exists: true } : {}),
    });
    // Once, for the id a commit would give the file; the comparison doesn't run it.
    const runs = existsSync(marker) ? readFileSync(marker, "utf8").trim().split("\n").length : 0;
    expect(runs).toBe(1);
    marked();
    expect(await pathStatus("note.md", dir)).toEqual({ path: "note.md", ...unchanged, sha: git(dir, "rev-parse", "HEAD:note.md") });
    writeFileSync(join(dir, "note.md"), "# Changed\n");
    expect(await pathStatus("note.md", dir)).toMatchObject({ ...unchanged, modified: true });
    expect(marked()).toBe(false);
    expect(readFileSync(join(dir, ".git", "index")).equals(index)).toBe(true);
  });
  it("a filter from the person's own settings still runs, and its answer counts", async () => {
    git(dir, "config", "--unset-all", `filter.own=one.${kind}`);
    git(dir, "config", "--global", "filter.own=one.clean", own);
    stale();
    const state = await gitState(dir);
    expect(marked()).toBe(true);
    expect(state).not.toHaveProperty("undetermined");
    writeFileSync(join(dir, "with.md"), "plain 2\n");
    expect(await gitState(dir)).toMatchObject({ dirty: true });
  });
  it("a filter named in a file that the folder's settings include isn't run either", async () => {
    git(dir, "config", "--unset-all", `filter.own=one.${kind}`);
    writeFileSync(join(dir, ".git", "more"), `[filter "own=one"]\n\t${kind} = ${own}\n`);
    git(dir, "config", "include.path", "more");
    writeFileSync(join(dir, "with.md"), "plain 2\n");
    marked();
    expect(await gitState(dir)).toMatchObject({ dirty: false, undetermined: ["with.md"] });
    expect(marked()).toBe(false);
  });

  it.each(["extension", "Extension"])("the person's own filter isn't run where the folder names steps for it (%s)", async (word) => {
    git(dir, "config", "--unset-all", `filter.own=one.${kind}`);
    git(dir, "config", "--global", "filter.own=one.clean", own);
    git(dir, "config", `lfs.${word}.one.clean`, "true");
    writeFileSync(join(dir, "with.md"), "plain 2\n");
    marked();
    expect(await gitState(dir)).toMatchObject({ dirty: false, undetermined: ["with.md"] });
    expect(marked()).toBe(false);
  });

  it("a Git that can't say where a setting comes from leaves every filter out", async () => {
    const real = spawnSync("/bin/sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
    const older = join(tmp, "older");
    mkdirSync(older);
    writeFileSync(join(older, "git"), `#!/bin/sh\nfor a in "$@"; do [ "$a" = --show-scope ] && exit 129; done\nexec "${real}" "$@"\n`);
    chmodSync(join(older, "git"), 0o755);
    writeFileSync(join(dir, "with.md"), "plain 2\n");
    const path = process.env.PATH;
    process.env.PATH = [older, path].join(delimiter);
    try {
      expect(await gitState(dir)).toMatchObject({ dirty: false, undetermined: ["with.md"] });
    } finally {
      process.env.PATH = path;
    }
    expect(marked()).toBe(false);
  });
  it.runIf(kind === "clean")("a commit still runs it, also right after a read", async () => {
    writeFileSync(join(dir, "with.md"), "plain 2\n");
    await gitState(dir);
    await pathStatus("with.md", dir);
    const capabilities = { git: commitRunner, filesystem: nodeLocalEffectFileSystem };
    const read = await pathRevision(dir, "with.md", commitRunner);
    if (read.status !== "ok") throw new Error(read.message);
    marked();
    const made = await commitPaths({
      operation: "commit_paths", trailers: {}, root: dir, message: "with the filter", paths: [{ path: "with.md", expected_revision: read.revision }],
      author: { name: "Test", email: "test@example.com" }, committer: { name: "Test", email: "test@example.com" },
    }, capabilities);
    expect(made).toMatchObject({ status: "ok" });
    expect(marked()).toBe(true);
    expect(git(dir, "show", "HEAD:with.md")).toBe("kept 2");
  });
});

describe.skipIf(!usable).each(inEach(["clean", "process"]))("a folder whose settings have names that are hard to read (%s, %s)", (language, kind) => {
  beforeEach(() => {
    vi.stubEnv("LC_ALL", language);
    vi.stubEnv("GIT_CONFIG_GLOBAL", join(tmp, "global"));
    writeFileSync(join(tmp, "global"), "");
  });
  afterEach(() => { vi.unstubAllEnvs(); });
  const config = () => join(dir, ".git", "config");
  const attributes = () => join(dir, ".git", "info", "attributes");

  it("a name that isn't UTF-8: no file is compared, and of none is said that it's unchanged", async () => {
    const name = Buffer.from([0x6f, 0xff, 0x6e]);
    writeFileSync(join(dir, "gone.md"), "# Gone\n");
    git(dir, "add", ".");
    git(dir, "commit", "-q", "-m", "more");
    writeFileSync(config(), Buffer.concat([readFileSync(config()), Buffer.from('[filter "'), name, Buffer.from(`"]\n\t${kind} = ${program}\n`)]));
    writeFileSync(attributes(), Buffer.concat([Buffer.from("*.md filter="), name, Buffer.from("\n")]));
    stale();
    run(dir, "status", "--porcelain");
    expect(marked()).toBe(true); // the control
    stale();
    writeFileSync(join(dir, "new.md"), "# New\n");
    expect(await gitState(dir)).toMatchObject({ repoRoot: dir, branch: "main", dirty: false, undetermined: ["gone.md", "note.md"], untrackedInTrackedDirs: ["new.md"] });
    expect(marked()).toBe(false);
    expect(await pathStatus("note.md", dir)).toMatchObject({ inIndex: false, modified: false, undetermined: true, inTracked: true });
    expect(await pathStatus("new.md", dir)).not.toHaveProperty("undetermined");
    marked(); // the file's id is made with it
    rmSync(join(dir, "gone.md"));
    expect(await gitState(dir)).toMatchObject({ dirty: true, undetermined: ["note.md"] });
    expect(await pathStatus("gone.md", dir)).toMatchObject({ modified: true });
    git(dir, "rm", "-q", "--cached", "gone.md");
    expect(await gitState(dir)).toMatchObject({ dirty: true, undetermined: ["note.md"] });
    expect(marked()).toBe(false);
  });

  it("a long list of names with letters outside ASCII: each is read whole", async () => {
    const names = Array.from({ length: 600 }, (_, i) => `${"ć".repeat(100)}${1000 + i}`);
    names.forEach((_, i) => writeFileSync(join(dir, `f${i}.md`), "# F\n"));
    git(dir, "add", ".");
    git(dir, "commit", "-q", "-m", "more");
    const plain = readFileSync(config(), "utf8");
    // A piece of Git's answer ends where it ends: one byte more or less before it, and it ends inside a letter.
    for (const first of ["a", "ab"]) {
      writeFileSync(config(), [plain, ...[first, ...names].map((name) => `[filter "${name}"]\n\t${kind} = ${program}\n`)].join(""));
      writeFileSync(attributes(), names.map((name, i) => `f${i}.md filter=${name}\n`).join(""));
      stale();
      const state = await gitState(dir);
      expect(marked()).toBe(false);
      expect(state).toMatchObject({ dirty: false });
      expect(state).not.toHaveProperty("undetermined");
    }
    writeFileSync(join(dir, "f1.md"), "# G\n");
    expect(await gitState(dir)).toMatchObject({ dirty: false, undetermined: ["f1.md"] });
    expect(marked()).toBe(false);
  }, 30_000);
});

/** `filter` keeps every file from being compared, `ours` leaves one out, and with neither all are compared as Git does. */
const SITUATIONS = ["plain", "with a filter of its own", "with a filter whose name isn't UTF-8"] as const;
function inSituation(situation: (typeof SITUATIONS)[number], attributes: string): void {
  const name = situation === SITUATIONS[1] ? Buffer.from("own") : situation === SITUATIONS[2] ? Buffer.from([0x6f, 0xff, 0x6e]) : undefined;
  const config = join(dir, ".git", "config");
  const filter = join(tmp, "filter.sh");
  writeFileSync(filter, `#!/bin/sh\necho ran >> "${filtered}"\ncat\n`);
  chmodSync(filter, 0o755);
  if (name) writeFileSync(config, Buffer.concat([readFileSync(config), Buffer.from('[filter "'), name, Buffer.from(`"]\n\tclean = ${filter}\n`)]));
  writeFileSync(join(dir, ".git", "info", "attributes"), Buffer.concat([Buffer.from("*.md "), Buffer.from(attributes), ...(name ? [Buffer.from(" filter="), name] : []), Buffer.from("\n")]));
}
/** Where that filter says that it ran, apart from every other program. */
let filtered: string;
beforeEach(() => { filtered = join(tmp, "filtered"); });
/** One file staged, one changed on disk, one that only looks older. */
function someChanges(): void {
  for (const file of ["staged.md", "changed.md"]) writeFileSync(join(dir, file), "# One\n");
  git(dir, "add", ".");
  git(dir, "commit", "-q", "-m", "more");
  writeFileSync(join(dir, "staged.md"), "# Two\n");
  git(dir, "add", "staged.md");
  writeFileSync(join(dir, "changed.md"), "# Two\n");
}

describe.skipIf(!usable).each(inEach(SITUATIONS))("a folder that names a program for its diffs (%s, %s)", (language, situation) => {
  beforeEach(() => {
    vi.stubEnv("LC_ALL", language);
    vi.stubEnv("GIT_CONFIG_GLOBAL", join(tmp, "global"));
    writeFileSync(join(tmp, "global"), "");
    someChanges();
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each([
    ["external", ["diff.external"], "-diff"],
    ["command", ["diff.own.command"], "diff=own"],
    ["textconv", ["diff.own.textconv"], "diff=own"],
  ] as const)("%s", async (_, [key], attributes) => {
    git(dir, "config", key, program);
    git(dir, "config", "diff.trustExitCode", "true");
    git(dir, "config", "diff.own.trustExitCode", "true");
    inSituation(situation, attributes);
    run(dir, "diff", "--cached", "--quiet");
    expect(marked()).toBe(true); // the control
    stale();
    rmSync(filtered, { force: true });
    expect(await gitState(dir)).toMatchObject({ dirty: true });
    expect(await stagedIdeaspacePaths(dir)).toEqual(["staged.md"]);
    expect(existsSync(filtered)).toBe(false);
    const [staged, changed] = [await pathStatus("staged.md", dir), await pathStatus("changed.md", dir)];
    // A file's id is made with its filter, and with nothing else.
    expect(existsSync(filtered)).toBe(situation !== SITUATIONS[0]);
    expect(marked()).toBe(false);
    expect(staged).toMatchObject({ inIndex: true });
    expect(changed).toMatchObject(situation === SITUATIONS[0] ? { inIndex: false, modified: true } : { inIndex: false, undetermined: true });
  });
});

describe.skipIf(!usable).each(inEach(SITUATIONS))("a folder that names a program wherever a setting can (%s, %s)", (language, situation) => {
  it("is read without any of them", async () => {
    vi.stubEnv("LC_ALL", language);
    vi.stubEnv("GIT_CONFIG_GLOBAL", join(tmp, "global"));
    writeFileSync(join(tmp, "global"), "");
    try {
      someChanges();
      const named = ["core.fsmonitor", "core.editor", "sequence.editor", "core.pager", "pager.log", "pager.diff", "pager.status", "core.askPass", "core.sshCommand", "core.gitProxy", "core.alternateRefsCommand", "credential.helper",
        "diff.external", "diff.own.command", "diff.own.textconv", "difftool.own.cmd", "mergetool.own.cmd", "merge.own.driver", "gpg.program", "gpg.ssh.program", "gpg.x509.program", "gpg.ssh.defaultKeyCommand",
        "interactive.diffFilter", "trailer.own.command", "trailer.own.cmd", "uploadpack.packObjectsHook", "remote.origin.uploadpack", "remote.origin.vcs", "browser.own.cmd", "tar.own.command"];
      for (const key of named) git(dir, "config", key, program);
      for (const [key, value] of [["diff.trustExitCode", "true"], ["diff.own.trustExitCode", "true"], ["diff.tool", "own"], ["merge.tool", "own"], ["web.browser", "own"], ["log.showSignature", "true"], ["commit.gpgSign", "true"],
        ["alias.status", `!${program}`], ["alias.diff", `!${program}`], ["remote.origin.url", `ext::${program}`], ["protocol.ext.allow", "always"], ["status.submoduleSummary", "true"], ["core.untrackedCache", "true"]] as const) git(dir, "config", key, value);
      mkdirSync(join(dir, "steps"));
      git(dir, "config", "core.hooksPath", join(dir, "steps"));
      for (const step of ["post-index-change", "reference-transaction", "pre-auto-gc", "post-checkout"]) {
        writeFileSync(join(dir, "steps", step), `#!/bin/sh\nexec "${program}"\n`);
        chmodSync(join(dir, "steps", step), 0o755);
        git(dir, "config", `hook.ć-${step}.command`, program);
        git(dir, "config", `hook.ć-${step}.event`, step);
      }
      inSituation(situation, "diff=own merge=own");
      stale();
      run(dir, "status", "--porcelain");
      expect(marked()).toBe(true); // the control
      stale();
      rmSync(filtered, { force: true });
      expect(await gitState(dir)).toMatchObject({ dirty: true });
      expect(await stagedIdeaspacePaths(dir)).toEqual(["staged.md"]);
      expect((await recentActivity(dir)).commits).toHaveLength(2);
      expect(await lastCommitTime(dir, "note.md")).toBeGreaterThan(0);
      expect(marked()).toBe(false);
      expect(existsSync(filtered)).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe.skipIf(!usable)("a folder with a submodule", () => {
  let inner: string;
  beforeEach(() => {
    inner = join(dir, "inner");
    git(tmp, "init", "-q", "-b", "main", inner);
    git(inner, "config", "user.name", "Test");
    git(inner, "config", "user.email", "test@example.com");
    writeFileSync(join(inner, "with.md"), "plain\n");
    git(inner, "add", ".");
    git(inner, "commit", "-q", "-m", "inner");
    spawnSync("git", ["-C", dir, "-c", "advice.addEmbeddedRepo=false", "add", "inner"]);
    writeFileSync(join(dir, ".gitmodules"), '[submodule "inner"]\n\tpath = inner\n\turl = ./inner\n');
    git(dir, "add", ".gitmodules");
    git(dir, "commit", "-q", "-m", "with inner");
    git(dir, "config", "submodule.inner.ignore", "none");
    git(dir, "config", "diff.ignoreSubmodules", "none");
    writeFileSync(join(inner, ".git", "info", "attributes"), "* filter=own\n");
    git(inner, "config", "filter.own.clean", program);
    writeFileSync(join(inner, "with.md"), "other\n");
    marked();
  });

  it("the control: plain Git looks at the files inside", () => {
    expect(git(dir, "status", "--porcelain")).toContain("inner");
    expect(marked()).toBe(true);
  });
  it("the commit it is at is read, not the files inside", async () => {
    expect(await gitState(dir)).toMatchObject({ dirty: false });
    expect(await pathStatus("inner", dir)).toMatchObject({ modified: false });
    expect(marked()).toBe(false);
    git(inner, "config", "--unset", "filter.own.clean");
    git(inner, "commit", "-q", "-am", "moved on");
    expect(await gitState(dir)).toMatchObject({ dirty: true });
    expect(await pathStatus("inner", dir)).toMatchObject({ modified: true });
  });
});

describe.skipIf(!usable)("a folder that was unpacked", () => {
  beforeEach(() => {
    const step = join(dir, ".git", "hooks", "post-index-change");
    mkdirSync(join(dir, ".git", "hooks"), { recursive: true });
    writeFileSync(step, `#!/bin/sh\nexec "${program}"\n`);
    chmodSync(step, 0o755);
    stale();
  });

  it("the control: plain Git writes the index back, for one file and for the folder", () => {
    run(dir, "diff", "--quiet", "--", "note.md");
    expect(marked()).toBe(true);
    stale();
    git(dir, "status", "--porcelain");
    expect(marked()).toBe(true);
  });
  it("one file's state is read the same way, and an unchanged file isn't modified", async () => {
    expect(await pathStatus("note.md", dir)).toMatchObject(unchanged);
    expect(marked()).toBe(false);
  });
  it("the folder's state is read, and nothing is written back", async () => {
    const index = readFileSync(join(dir, ".git", "index"));
    expect(await gitState(dir)).toMatchObject({ dirty: false });
    expect(marked()).toBe(false);
    expect(readFileSync(join(dir, ".git", "index")).equals(index)).toBe(true);
  });
});

describe.skipIf(!usable)("a folder whose commit is signed", () => {
  beforeEach(() => {
    const [head, ...rest] = git(dir, "cat-file", "commit", "HEAD").split("\n\n");
    const made = spawnSync("git", ["-C", dir, "hash-object", "-t", "commit", "-w", "--stdin"], {
      encoding: "utf8",
      input: `${head}\ngpgsig -----BEGIN PGP SIGNATURE-----\n \n AAAA\n -----END PGP SIGNATURE-----\n\n${rest.join("\n\n")}\n`,
    });
    git(dir, "update-ref", "HEAD", made.stdout.trim());
    git(dir, "config", "log.showSignature", "true");
    git(dir, "config", "gpg.program", program);
    marked();
  });

  it("the control: plain Git checks it", () => {
    run(dir, "log", "-1");
    expect(marked()).toBe(true);
  });
  it("its history is read as in every folder", async () => {
    expect((await recentActivity(dir)).commits).toMatchObject([{ subject: "initial", author: "Test" }]);
    expect(await lastCommitTime(dir, "note.md")).toBeGreaterThan(0);
    expect(marked()).toBe(false);
  });
});

describe.skipIf(!usable)("a copy made without the files' content", () => {
  let copy: string;
  beforeEach(() => {
    writeFileSync(join(dir, "note.md"), `${"A line that stays.\n".repeat(20)}`);
    git(dir, "commit", "-q", "-am", "longer");
    git(dir, "mv", "note.md", "moved.md");
    writeFileSync(join(dir, "moved.md"), `${"A line that stays.\n".repeat(20)}One more.\n`);
    git(dir, "commit", "-q", "-am", "moved");
    git(dir, "config", "uploadpack.allowFilter", "true");
    copy = join(tmp, "copy");
    git(tmp, "clone", "-q", "--no-checkout", "--filter=blob:none", `file://${dir}`, copy);
    git(copy, "config", "remote.origin.url", "ssh://nowhere.invalid/x");
    git(copy, "config", "core.sshCommand", program);
    marked();
  });

  it("the control: plain Git goes and gets it", () => {
    run(copy, "show", "HEAD:moved.md");
    expect(marked()).toBe(true);
  });
  it("where the contents are there, a rename is still one", async () => {
    expect((await recentActivity(dir)).changedFiles[0]).toEqual({ status: "R", path: "moved.md" });
  });
  it("its history is read from what the copy holds", async () => {
    const { commits, changedFiles } = await recentActivity(copy);
    expect(commits.map((commit) => commit.subject)).toEqual(["moved", "longer", "initial"]);
    expect(changedFiles).toEqual([{ status: "A", path: "moved.md" }, { status: "D", path: "note.md" }]);
    expect(marked()).toBe(false);
  });
  it("an older Git, which doesn't know the setting, reads it the same way", async () => {
    const real = spawnSync("/bin/sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
    const older = join(tmp, "older");
    mkdirSync(older);
    writeFileSync(join(older, "git"), `#!/bin/sh\nunset GIT_NO_LAZY_FETCH\nexec "${real}" "$@"\n`);
    chmodSync(join(older, "git"), 0o755);
    git(copy, "config", "protocol.ssh.allow", "always");
    const path = process.env.PATH;
    process.env.PATH = [older, path].join(delimiter);
    try {
      run(copy, "show", "HEAD:moved.md");
      expect(marked()).toBe(true); // the control
      expect((await recentActivity(copy)).commits).toHaveLength(3);
    } finally {
      process.env.PATH = path;
    }
    expect(marked()).toBe(false);
  });
});
