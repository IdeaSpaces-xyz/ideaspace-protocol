import { spawn } from "node:child_process";
import { lstat as nodeLstat, realpath as nodeRealpath } from "node:fs/promises";
import { isAbsolute, join, resolve } from "node:path";
import type {
  LocalEffectReadFileSystem,
  LocalGitResult,
  LocalGitRunner,
  PathRevision,
  PathRevisionReadError,
  PathRevisionReadResult,
} from "./local-effects.js";
import { validateLocalEffectPath } from "./local-effects.js";
import { classifyRepositoryPath } from "./repository-path.js";

/**
 * Local read-only git primitives for orientation and capture state.
 *
 * They shell out to the local `git` binary and never touch the network. The
 * session-start block uses `gitState` / `recentActivity`; capture surfaces use
 * repo resolution, single-path status, and staged-knowledge discovery without
 * routing those reads through a platform executable.
 */

/** Field separator for parseable git formats (ASCII unit separator). */
const FS = "\x1f";
/** Record marker prefixed to commit header lines in a `--name-status` log. */
const REC = "\x01";

/** Default number of commits surfaced on a first session (no `sinceSha`). */
const DEFAULT_COMMIT_LIMIT = 20;

export interface GitState {
  /** Absolute path to the git toplevel — the canonical repo root. */
  repoRoot: string;
  /** Current HEAD commit SHA, or `null` when the repo has no commits. */
  headSha: string | null;
  /** Current branch name, or `null` in detached HEAD. */
  branch: string | null;
  /** Commits ahead of upstream, or `null` when there is no upstream. */
  ahead: number | null;
  /** Commits behind upstream, or `null` when there is no upstream. */
  behind: number | null;
  /** True when tracked files have staged or unstaged modifications. */
  dirty: boolean;
  /**
   * Tracked files whose state isn't known, repo-relative; absent when there are
   * none. They look different from the index, but the repository's own settings
   * name a filter for them, and a read doesn't run it. Neither changed nor
   * unchanged may be said of them, and they never make the tree `dirty`. Where
   * such a filter can't be told by its name, these are all tracked files.
   */
  undetermined?: string[];
  /**
   * Untracked files sitting inside already-tracked directories — new knowledge
   * dropped into an established area, not whole new untracked trees. Git
   * collapses a wholly-untracked directory into a single `dir/` entry, so these
   * are exactly the porcelain `??` entries that are individual files.
   */
  untrackedInTrackedDirs: string[];
}

/** What a surface says about {@link GitState.undetermined}, or `null` when every file's state is known. */
export function undeterminedNote(state: Pick<GitState, "undetermined">): string | null {
  const count = state.undetermined?.length ?? 0;
  return count ? `couldn't tell for ${count} ${count === 1 ? "file" : "files"} with a filter of this repository` : null;
}

export interface CommitInfo {
  sha: string;
  subject: string;
  /** Committer date, ISO 8601. */
  date: string;
  author: string;
}

export interface ChangedFile {
  /** Single-letter status (M, A, D, R, …). */
  status: string;
  path: string;
}

export interface RecentActivity {
  commits: CommitInfo[];
  changedFiles: ChangedFile[];
}

/**
 * Settings every read here starts with, put before the verb, so a read goes the
 * same way in every folder. Only for a read, never for a commit: there the
 * person's own steps run. From Git 2.54 a setting can name a step too; the two
 * `hook.` lines are for those, and {@link namedStepsOff} for the names.
 */
const READ_SETTINGS: readonly string[] = [
  "-c", "core.fsmonitor=false",
  "-c", "core.hooksPath=/dev/null",
  "-c", "hook.post-index-change.enabled=false",
  "-c", "hook.reference-transaction.enabled=false",
  "-c", "log.showSignature=false",
];

/**
 * Git answers a read from what the folder holds, without the network. Only a
 * comparison of one file may note its time again in the index. Git before 2.44
 * doesn't know `GIT_NO_LAZY_FETCH`; there, no transport being allowed has the
 * same effect.
 */
const READ_ENVIRONMENT: Readonly<Record<string, string>> = {
  GIT_OPTIONAL_LOCKS: "0",
  GIT_NO_LAZY_FETCH: "1",
  GIT_ALLOW_PROTOCOL: "none",
};

/** Run a git subcommand that only reads; `input`, when given, is its standard input. Resolves `{ ok, out }`. Never rejects.
 * Shared read primitive — `surface-state.ts` reuses it rather than hand-rolling
 * a copy. Never for a commit or any other write (see {@link READ_SETTINGS}). */
export function runGit(
  repoRoot: string,
  args: string[],
  settings: Readonly<Record<string, string>> = {},
  input?: string,
): Promise<{ ok: boolean; out: string; code: number | null }> {
  return new Promise((resolve) => {
    const proc = spawn("git", ["-C", repoRoot, ...READ_SETTINGS, ...args], {
      env: { ...process.env, ...READ_ENVIRONMENT, ...settings },
      stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    });
    proc.stdin?.on("error", () => {}); // Git may stop before it has read it all.
    proc.stdin?.end(input);
    const out: Buffer[] = [];
    proc.stdout?.on("data", (d: Buffer) => out.push(d));
    // Read as text once it's whole: a piece can end inside a letter.
    proc.on("close", (code) => resolve({ ok: code === 0, out: Buffer.concat(out).toString("utf8"), code }));
    proc.on("error", () => resolve({ ok: false, out: "", code: null }));
  });
}

/**
 * The names of all settings Git reads here, and with `--show-scope` where each
 * is from. They are picked by our own patterns: a search by Git goes by the
 * language it runs in, and there it passes over a name it can't read.
 */
function listSettings(repoRoot: string, ...options: string[]): ReturnType<typeof runGit> {
  return runGit(repoRoot, ["config", "-z", ...options, "--list", "--name-only"]);
}
const NAMES_STEP = /^hook\..*\.(command|event)$/s;
const NAMES_FILTER = /^filter\..*\.(clean|process)$/s;
/** Git LFS reads its settings without regard to case. */
const NAMES_LFS_STEP = /^lfs\.extension\./i;

/** Before the paths of a `diff` that only says whether something differs: Git compares the contents itself, and starts no program that a setting names for it. */
const PLAIN_DIFF: readonly string[] = ["--no-ext-diff", "--no-textconv"];

/**
 * The environment for a read that compares with the files on disk: each step
 * named in the settings is off, by its name, after the settings the caller
 * already has. Git 2.54 has only the names; later ones also have the events.
 */
async function namedStepsOff(repoRoot: string): Promise<Record<string, string>> {
  const found = await listSettings(repoRoot);
  const names = new Set(found.out.split("\0").filter((key) => NAMES_STEP.test(key)).map((key) => key.slice("hook.".length, key.lastIndexOf("."))));
  return withSettings({}, [...names].map((name) => [`hook.${name}.enabled`, "false"]));
}

/** `settings` with these pairs after the ones it has, or after the caller's own. */
function withSettings(
  settings: Readonly<Record<string, string>>,
  pairs: ReadonlyArray<readonly [string, string]>,
): Record<string, string> {
  if (!pairs.length) return { ...settings };
  const before = settings.GIT_CONFIG_COUNT ?? process.env.GIT_CONFIG_COUNT ?? "";
  let count = /^\d+$/.test(before) ? Number(before) : 0;
  const out: Record<string, string> = { ...settings };
  for (const [key, value] of pairs) {
    out[`GIT_CONFIG_KEY_${count}`] = key;
    out[`GIT_CONFIG_VALUE_${count}`] = value;
    count += 1;
  }
  return { ...out, GIT_CONFIG_COUNT: String(count) };
}

/**
 * The filters that the repository's own settings name. A filter from the
 * person's own settings isn't among them and still runs, unless the repository
 * names extensions for Git LFS: those are steps that the person's own filter
 * would take, so there every filter counts. It does too with Git before 2.26,
 * which doesn't say where a setting comes from. `null` when they can't all be
 * told: the settings can't be read, or a name isn't UTF-8 and so can't be given
 * back to Git. Then nothing on disk may be compared, see {@link notCompared}.
 */
async function ownFilters(repoRoot: string): Promise<Set<string> | null> {
  const named = (keys: string[]) => {
    const names = keys.filter((key) => NAMES_FILTER.test(key)).map((key) => key.slice("filter.".length, key.lastIndexOf(".")));
    return names.some((name) => name.includes("\uFFFD")) ? null : new Set(names);
  };
  const found = await listSettings(repoRoot, "--show-scope");
  if (!found.ok) {
    const every = await listSettings(repoRoot);
    return every.ok ? named(every.out.split("\0")) : null;
  }
  const parts = found.out.split("\0");
  const others: string[] = [];
  const own: string[] = [];
  for (let i = 0; i + 1 < parts.length; i += 2) (parts[i] === "local" || parts[i] === "worktree" ? own : others).push(parts[i + 1]);
  const counted = own.some((key) => NAMES_LFS_STEP.test(key)) ? [...own, ...others] : own;
  return named(counted);
}

/** Each of these filters off. For a read only: with one off, a commit would keep the file as it is on disk. */
function filtersOff(settings: Readonly<Record<string, string>>, filters: ReadonlySet<string>): Record<string, string> {
  return withSettings(settings, [...filters].flatMap((name) => [
    [`filter.${name}.clean`, ""],
    [`filter.${name}.process`, ""],
    [`filter.${name}.required`, "false"],
  ] as const));
}

/** Tracked files that differ from the index on disk, sorted by whether that can be said. Writes nothing back. */
async function comparedWithout(
  repoRoot: string,
  filters: ReadonlySet<string>,
  settings: Readonly<Record<string, string>>,
  path?: string,
): Promise<{ changed: boolean; undetermined: string[] }> {
  const status = await runGit(
    repoRoot,
    ["status", "--porcelain", "-z", "--no-renames", "--untracked-files=no", "--ignore-submodules=dirty", ...(path === undefined ? [] : ["--", path])],
    settings,
  );
  const entries = status.ok ? status.out.split("\0").filter(Boolean).map((entry) => ({ staged: entry[0] !== " ", disk: entry[1], path: entry.slice(3) })) : [];
  const different = entries.filter((entry) => entry.disk === "M").map((entry) => entry.path);
  const attributes = different.length
    ? await runGit(repoRoot, ["check-attr", "-z", "--stdin", "filter"], {}, `${different.join("\0")}\0`)
    : { ok: true, out: "" };
  const fields = attributes.out.split("\0");
  const known = new Set<string>();
  if (attributes.ok) {
    for (let i = 0; i + 2 < fields.length; i += 3) if (!filters.has(fields[i + 2])) known.add(fields[i]);
  }
  return {
    // For one path the index's own changes are asked for on their own.
    changed: entries.some((entry) => (path === undefined && entry.staged) || (entry.disk !== " " && (entry.disk !== "M" || known.has(entry.path)))),
    undetermined: different.filter((file) => !known.has(file)),
  };
}

/**
 * What can be said where a filter can't be switched off by its name: which files
 * are gone, and what is staged. No file's content is read, so of every other
 * tracked file it isn't known whether it changed.
 */
async function notCompared(repoRoot: string, path?: string): Promise<{ changed: boolean; undetermined: string[] }> {
  const at = path === undefined ? [] : ["--", path];
  const files = async (...options: string[]) => (await runGit(repoRoot, ["ls-files", "-z", ...options, ...at])).out.split("\0").filter(Boolean);
  const [tracked, gone, staged] = await Promise.all([
    files(),
    files("--deleted"),
    // For one path the index's own changes are asked for on their own.
    path === undefined ? runGit(repoRoot, ["diff", "--cached", "--quiet", ...PLAIN_DIFF, "--ignore-submodules=dirty"]) : undefined,
  ]);
  const missing = new Set(gone);
  return { changed: missing.size > 0 || staged?.code === 1, undetermined: tracked.filter((file) => !missing.has(file)) };
}

/**
 * Resolve the git toplevel for a directory, or `null` outside a work tree.
 *
 * Kept separate from {@link gitState}: an unborn repo and a non-repo can both
 * have no HEAD or branch, but surfaces must distinguish them when deciding
 * whether to render repo state or report "not inside a git repository".
 */
export async function resolveRepoRoot(cwd: string): Promise<string | null> {
  const result = await runGit(cwd, ["rev-parse", "--show-toplevel"]);
  return result.ok ? result.out.trim() || null : null;
}

export interface PathStatus {
  /** The path supplied by the caller. */
  path: string;
  /** Whether the worktree file exists, represented by a content blob SHA. */
  exists: boolean;
  /** Content blob SHA — the optimistic-concurrency token used by `if_match`. */
  sha: string | null;
  /** Whether the index differs from HEAD for this path. */
  inIndex: boolean;
  /** Whether the worktree differs from the index for this path. */
  modified: boolean;
  /**
   * Present when `modified` can't be told: the repository's own settings name a
   * filter for this path, and the comparison doesn't run it. `sha` is still the
   * id a commit would give the file, so asking for it does run the filter.
   */
  undetermined?: true;
  /** Whether git tracks the path in its index (committed or newly staged). */
  inTracked: boolean;
}

/**
 * Read one path's content/index state without mutating the repository.
 * `path` may be absolute; a relative path resolves against `repoRoot` through
 * git's `-C` context.
 */
export async function pathStatus(path: string, repoRoot: string): Promise<PathStatus> {
  const [steps, filters] = await Promise.all([namedStepsOff(repoRoot), ownFilters(repoRoot)]);
  const settings = filters ? filtersOff(steps, filters) : steps;
  // `diff` notes file times again in the index. With a filter off it would note
  // a comparison that wasn't made in full, so there `status` answers instead.
  const onDisk = async () => {
    if (!filters) return notCompared(repoRoot, path);
    if (filters.size) return comparedWithout(repoRoot, filters, settings, path);
    const compared = await runGit(repoRoot, ["diff", "--quiet", ...PLAIN_DIFF, "--ignore-submodules=dirty", "--", path], settings);
    return { changed: compared.code === 1, undetermined: [] };
  };
  const [hash, staged, disk, tracked] = await Promise.all([
    runGit(repoRoot, ["hash-object", "--", path]),
    runGit(repoRoot, ["diff", "--cached", "--quiet", ...PLAIN_DIFF, "--ignore-submodules=dirty", "--", path], settings),
    onDisk(),
    runGit(repoRoot, ["ls-files", "--error-unmatch", "--", path]),
  ]);
  const sha = hash.ok ? hash.out.trim() || null : null;
  return {
    path,
    exists: sha !== null,
    sha,
    inIndex: staged.code === 1,
    modified: disk.changed,
    inTracked: tracked.ok,
    ...(disk.undetermined.length && !disk.changed ? { undetermined: true as const } : {}),
  };
}

const nodeReadFileSystem: LocalEffectReadFileSystem = {
  realpath: (path) => nodeRealpath(path),
  async lstat(path) {
    try {
      const stat = await nodeLstat(path);
      return {
        kind: stat.isSymbolicLink()
          ? "symlink"
          : stat.isFile()
            ? "file"
            : stat.isDirectory()
              ? "directory"
              : "other",
        mode: stat.mode,
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  },
};

/**
 * Read one portable path revision through a caller-supplied stock-Git runner.
 *
 * The function is read-only: it checks the canonical worktree boundary and
 * existing path components without following symlinks, then hashes the
 * worktree bytes and reads the stage-0 index and HEAD blob ids. It never
 * discovers a Git executable, mutates the object database, or contacts a
 * remote. Object-id length and algorithm are deliberately opaque.
 */
export async function pathRevision(
  root: string,
  path: string,
  runner: LocalGitRunner,
  filesystem: LocalEffectReadFileSystem = nodeReadFileSystem,
): Promise<PathRevisionReadResult> {
  const pathIssue = validateLocalEffectPath(path);
  if (pathIssue) {
    return revisionError(pathIssue.code, "preflight", pathIssue.message, path);
  }
  if (typeof root !== "string" || root.length === 0 || !isAbsolute(root)) {
    return revisionError("invalid_root", "preflight", "root must be an absolute path", path);
  }

  let canonicalRoot: string;
  try {
    canonicalRoot = await filesystem.realpath(root);
  } catch (error) {
    return revisionError("invalid_root", "preflight", "root does not resolve", path, detail(error));
  }
  if (resolve(root) !== canonicalRoot) {
    return revisionError(
      "invalid_root",
      "preflight",
      "root must be the canonical worktree path",
      path,
    );
  }

  const top = await runLocalGit(runner, root, ["rev-parse", "--show-toplevel"]);
  if (!top.ok) {
    return revisionError(
      top.code === null ? "git_unavailable" : "not_git_repository",
      "preflight",
      "root is not a Git worktree",
      path,
      top.stderr?.trim() || undefined,
    );
  }

  let gitRoot: string;
  try {
    gitRoot = await filesystem.realpath(top.stdout.trim());
  } catch (error) {
    return revisionError(
      "not_git_repository",
      "preflight",
      "Git did not return a valid worktree root",
      path,
      detail(error),
    );
  }
  if (gitRoot !== canonicalRoot) {
    return revisionError(
      "invalid_root",
      "preflight",
      "root is not the supplied repository's canonical worktree root",
      path,
    );
  }

  const componentError = await inspectPathComponents(canonicalRoot, path, filesystem);
  if (componentError) return componentError;

  const worktree = await worktreeObjectId(runner, root, path, filesystem);
  if (isRevisionError(worktree)) return worktree;
  const index = await indexObjectId(runner, root, path);
  if (isRevisionError(index)) return index;
  const head = await headObjectId(runner, root, path);
  if (isRevisionError(head)) return head;

  const revision: PathRevision = { worktree, index, head };
  return { status: "ok", operation: "path_revision", path, revision };
}

async function inspectPathComponents(
  root: string,
  path: string,
  filesystem: LocalEffectReadFileSystem,
): Promise<PathRevisionReadError | null> {
  const segments = path.split("/");
  let current = root;
  for (const [index, segment] of segments.entries()) {
    current = join(current, segment);
    try {
      const stat = await filesystem.lstat(current);
      if (stat === null) return null;
      if (stat.kind === "symlink") {
        return revisionError(
          "symlink_refused",
          "preflight",
          "selected path has a symlink target or ancestor",
          path,
        );
      }
      if (index < segments.length - 1 && stat.kind !== "directory") {
        return revisionError(
          "invalid_path",
          "preflight",
          "a path ancestor is not a directory",
          path,
        );
      }
      if (index === segments.length - 1 && stat.kind === "directory") {
        return revisionError(
          "uncommittable_path",
          "preflight",
          "selected path is a directory",
          path,
        );
      }
    } catch (error) {
      return revisionError(
        "invalid_path",
        "preflight",
        "selected path could not be inspected",
        path,
        detail(error),
      );
    }
  }
  return null;
}

async function worktreeObjectId(
  runner: LocalGitRunner,
  root: string,
  path: string,
  filesystem: LocalEffectReadFileSystem,
): Promise<string | null | PathRevisionReadError> {
  try {
    const stat = await filesystem.lstat(join(root, ...path.split("/")));
    if (stat === null) return null;
    if (stat.kind !== "file") {
      return revisionError(
        "uncommittable_path",
        "revision_check",
        "worktree path is not a regular file",
        path,
      );
    }
  } catch (error) {
    return revisionError(
      "invalid_path",
      "revision_check",
      "worktree path could not be read",
      path,
      detail(error),
    );
  }
  const result = await runLocalGit(runner, root, ["hash-object", "--", path]);
  if (!result.ok) return gitReadError(result, "revision_check", path, "could not hash worktree path");
  const oid = result.stdout.trim();
  return oid || revisionError("git_executor_failed", "revision_check", "Git returned no worktree object id", path);
}

async function indexObjectId(
  runner: LocalGitRunner,
  root: string,
  path: string,
): Promise<string | null | PathRevisionReadError> {
  const result = await runLocalGit(runner, root, [
    "ls-files",
    "--stage",
    "-z",
    "--",
    literalPathspec(path),
  ]);
  if (!result.ok) return gitReadError(result, "revision_check", path, "could not read index path");
  const entries = result.stdout.split("\0").filter(Boolean);
  if (entries.length === 0) return null;
  if (entries.length !== 1) {
    return revisionError(
      "uncommittable_path",
      "revision_check",
      "index path has unresolved merge stages",
      path,
    );
  }
  const match = /^(\d+) ([^ ]+) (\d+)\t/.exec(entries[0]);
  if (!match || match[3] !== "0") {
    return revisionError(
      "uncommittable_path",
      "revision_check",
      "index path has no single stage-0 blob",
      path,
    );
  }
  return match[2];
}

async function headObjectId(
  runner: LocalGitRunner,
  root: string,
  path: string,
): Promise<string | null | PathRevisionReadError> {
  const verify = await runLocalGit(runner, root, ["rev-parse", "--verify", "-q", "HEAD"]);
  if (!verify.ok) {
    if (verify.code === 1) return null;
    return gitReadError(verify, "revision_check", path, "could not resolve HEAD");
  }
  const result = await runLocalGit(runner, root, [
    "ls-tree",
    "-z",
    "HEAD",
    "--",
    literalPathspec(path),
  ]);
  if (!result.ok) return gitReadError(result, "revision_check", path, "could not read HEAD path");
  const entries = result.stdout.split("\0").filter(Boolean);
  if (entries.length === 0) return null;
  if (entries.length !== 1) {
    return revisionError("uncommittable_path", "revision_check", "HEAD path is not one file", path);
  }
  const match = /^(\d+) blob ([^\t]+)\t/.exec(entries[0]);
  if (!match) {
    return revisionError("uncommittable_path", "revision_check", "HEAD path is not a blob", path);
  }
  return match[2];
}

async function runLocalGit(
  runner: LocalGitRunner,
  root: string,
  args: readonly string[],
): Promise<LocalGitResult> {
  try {
    return await runner(root, args);
  } catch (error) {
    return { ok: false, stdout: "", stderr: detail(error), code: null };
  }
}

function gitReadError(
  result: LocalGitResult,
  phase: "preflight" | "revision_check",
  path: string,
  message: string,
): PathRevisionReadError {
  return revisionError(
    result.code === null ? "git_unavailable" : "git_executor_failed",
    phase,
    message,
    path,
    result.stderr?.trim() || undefined,
  );
}

function revisionError(
  code: PathRevisionReadError["code"],
  phase: PathRevisionReadError["phase"],
  message: string,
  path?: string,
  errorDetail?: string,
): PathRevisionReadError {
  return {
    status: "error",
    operation: "path_revision",
    code,
    phase,
    ...(path === undefined ? {} : { path }),
    message,
    ...(errorDetail === undefined ? {} : { detail: errorDetail }),
  };
}

function isRevisionError(value: unknown): value is PathRevisionReadError {
  return typeof value === "object" && value !== null && "status" in value;
}

/** Force Git pathspec consumers to interpret every request path literally. */
function literalPathspec(path: string): string {
  return `:(literal)${path}`;
}

function detail(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Shared protocol path already selected in Git: Markdown, agent context, or an
 * opaque extension payload. This predicate classifies only; it never stages.
 * Backslashes are accepted here as a host-path compatibility adapter around
 * the portable `/`-only classifier.
 */
export function isIdeaspacePath(path: string): boolean {
  const classification = classifyRepositoryPath(path.replace(/\\/g, "/"), "file");
  return (
    classification.status === "ok" &&
    (classification.role === "knowledge" ||
      classification.role === "agent-context" ||
      classification.role === "extension")
  );
}

/** Staged shared protocol paths, repo-relative, in git's deterministic output order. */
export async function stagedIdeaspacePaths(repoRoot: string): Promise<string[]> {
  const result = await runGit(repoRoot, ["diff", "--cached", "--name-only"], await namedStepsOff(repoRoot));
  if (!result.ok) return [];
  return result.out.split("\n").map((path) => path.trim()).filter(Boolean).filter(isIdeaspacePath);
}

/**
 * Unix committer time (seconds) of the most recent commit touching `path`, or
 * `null` if the path has no commit history (untracked/new). Uses commit time,
 * not filesystem mtime — mtimes drift across clone/rebase and would produce
 * false drift signals.
 */
export async function lastCommitTime(
  repoRoot: string,
  path: string,
): Promise<number | null> {
  const res = await runGit(repoRoot, ["log", "-1", "--format=%ct", "--", path]);
  if (!res.ok) return null;
  const t = parseInt(res.out.trim(), 10);
  return Number.isFinite(t) ? t : null;
}

/**
 * Snapshot of the working tree's git position. Pure read — no mutation.
 *
 * `repoRoot` is the git toplevel resolved from the passed path, so callers can
 * hand in any directory inside the repo and get a canonical root back (which
 * `walkPathContext` then walks down from).
 */
export async function gitState(repoRoot: string): Promise<GitState> {
  const top = await runGit(repoRoot, ["rev-parse", "--show-toplevel"]);
  const root = top.ok ? top.out.trim() : repoRoot;

  const headRes = await runGit(root, ["rev-parse", "--verify", "HEAD"]);
  const headSha = headRes.ok ? headRes.out.trim() || null : null;

  const branchRes = await runGit(root, ["rev-parse", "--abbrev-ref", "HEAD"]);
  const branchRaw = branchRes.ok ? branchRes.out.trim() : "";
  const branch = !branchRaw || branchRaw === "HEAD" ? null : branchRaw;

  // Ahead/behind only meaningful with an upstream; null otherwise.
  let ahead: number | null = null;
  let behind: number | null = null;
  const upstream = await runGit(root, [
    "rev-parse",
    "--abbrev-ref",
    "--symbolic-full-name",
    "@{upstream}",
  ]);
  if (upstream.ok && upstream.out.trim()) {
    const counts = await runGit(root, [
      "rev-list",
      "--left-right",
      "--count",
      "@{upstream}...HEAD",
    ]);
    if (counts.ok) {
      const [b, a] = counts.out.trim().split(/\s+/).map((n) => parseInt(n, 10));
      if (Number.isFinite(b)) behind = b;
      if (Number.isFinite(a)) ahead = a;
    }
  }

  const [steps, filters] = await Promise.all([namedStepsOff(root), ownFilters(root)]);
  if (!filters) {
    const [{ changed, undetermined }, untracked] = await Promise.all([
      notCompared(root),
      runGit(root, ["ls-files", "--others", "--exclude-standard", "--directory", "--no-empty-directory"]),
    ]);
    return {
      repoRoot: root, headSha, branch, ahead, behind, dirty: changed,
      ...(undetermined.length ? { undetermined } : {}),
      untrackedInTrackedDirs: untracked.out.split("\n").filter((path) => path && !path.endsWith("/")),
    };
  }
  const settings = filtersOff(steps, filters);
  // Passed on the command, because a setting of the folder can undo a setting.
  const status = await runGit(root, ["status", "--porcelain", "--ignore-submodules=dirty"], settings);
  let dirty = false;
  let undetermined: string[] = [];
  const untrackedInTrackedDirs: string[] = [];
  if (status.ok) {
    for (const line of status.out.split("\n")) {
      if (!line) continue;
      if (line.startsWith("??")) {
        const path = line.slice(3).trim();
        // A trailing slash means git collapsed a wholly-untracked directory;
        // individual files are new content in an existing tracked dir.
        if (path && !path.endsWith("/")) untrackedInTrackedDirs.push(path);
      } else {
        // Any tracked-file modification (staged or unstaged) makes us dirty.
        dirty = true;
      }
    }
  }
  if (dirty && filters.size) ({ changed: dirty, undetermined } = await comparedWithout(root, filters, settings));

  return {
    repoRoot: root, headSha, branch, ahead, behind, dirty,
    ...(undetermined.length ? { undetermined } : {}),
    untrackedInTrackedDirs,
  };
}

/**
 * What moved recently. With a `sinceSha` the range is precise
 * (`sinceSha..HEAD`); without one — a first session — it falls back to the
 * last {@link DEFAULT_COMMIT_LIMIT} commits. The fallback is a commit count,
 * not a time window: bounded and predictable, so the session block can't blow
 * its token budget on a busy repo (or come back empty on a dormant one).
 *
 * Both commits and changed files come from a single `git log --name-status`
 * pass, which sidesteps parent-of-root-commit edge cases in a diff range.
 */
export async function recentActivity(
  repoRoot: string,
  sinceSha?: string,
  limit = DEFAULT_COMMIT_LIMIT,
): Promise<RecentActivity> {
  const selector = sinceSha ? [`${sinceSha}..HEAD`] : [`-n`, String(limit)];
  const log = (...options: string[]) => runGit(repoRoot, [
    "log",
    ...selector,
    "--name-status",
    ...options,
    `--format=${REC}%H${FS}%s${FS}%cI${FS}%an`,
  ]);
  let res = await log();
  // Pairing a rename compares contents, which a copy made without them doesn't
  // hold. Asked without that, the log needs none: a rename is then D and A.
  if (!res.ok) res = await log("--no-renames");
  if (!res.ok) return { commits: [], changedFiles: [] };

  const commits: CommitInfo[] = [];
  // First (newest) status for a path wins, so the changed-file list reflects
  // each path's most recent movement across the range.
  const seen = new Set<string>();
  const changedFiles: ChangedFile[] = [];

  for (const raw of res.out.split("\n")) {
    if (!raw) continue;
    if (raw.startsWith(REC)) {
      const [sha, subject, date, author] = raw.slice(1).split(FS);
      commits.push({ sha, subject, date, author });
      continue;
    }
    // `STATUS\tpath` or, for renames/copies, `STATUS\told\tnew`.
    const parts = raw.split("\t");
    if (parts.length < 2) continue;
    const status = parts[0][0];
    const path = parts[parts.length - 1];
    if (seen.has(path)) continue;
    seen.add(path);
    changedFiles.push({ status, path });
  }

  return { commits, changedFiles };
}
