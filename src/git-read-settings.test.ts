// Every read starts Git with the same settings, so every folder is read the same way.
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { gitState, lastCommitTime, pathStatus, recentActivity, stagedIdeaspacePaths } from "./git.js";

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
