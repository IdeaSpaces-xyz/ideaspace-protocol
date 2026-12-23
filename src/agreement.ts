import { promises as fs } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { inspectFrontmatterSyntax, parseFrontmatter } from "./frontmatter.js";
import { parseRootNodeId } from "./root-identity.js";

export const CONTRACT_SOURCES = ["foundation", "agreement"] as const;
export type ContractSource = (typeof CONTRACT_SOURCES)[number];

export const PROMPT_PLACEMENTS = ["head", "history", "tail"] as const;
export type PromptPlacement = (typeof PROMPT_PLACEMENTS)[number];

export const CONTENT_REPRESENTATIONS = ["summary", "full"] as const;
export type ContentRepresentation = (typeof CONTENT_REPRESENTATIONS)[number];

/**
 * Representation of a loaded agent-context entry. `children` is the rung an
 * ambient Agreement longer than `agreementFullBytes` loads at: its summary and
 * its ATX headings.
 */
export type ContractEntryRepresentation = ContentRepresentation | "children";

/** Protocol default for `agreementFullBytes`: an ambient Agreement up to this many bytes loads in full. */
export const DEFAULT_AGREEMENT_FULL_BYTES = 12_288;

export type AgreementIssueCode =
  | "agreement_frontmatter_malformed"
  | "invalid_root_node_id"
  | "root_node_id_conflict"
  | "agent_context_unreadable"
  | "invalid_context"
  | "invalid_full_loads"
  | "invalid_full_load_path"
  | "duplicate_full_load"
  | "missing_full_load";

export interface AgreementIssue {
  /** Absolute Agreement or declared-load path. */
  path: string;
  code: AgreementIssueCode;
  detail: string;
}

export interface AgreementContextFile {
  /** Direct `_agent/` Markdown basename without `.md`. */
  name: string;
  /** Absolute file path. */
  path: string;
  /** Absolute position carrying this `_agent/`. */
  sourcePosition: string;
  content: string;
  representation: ContentRepresentation;
}

export interface AgreementLevel {
  /** Absolute position carrying this `_agent/`. */
  dir: string;
  /** Absolute Agreement path when this level declares one. */
  agreementPath: string | null;
  files: AgreementContextFile[];
}

/** An Agreement level above the root, left out of the frame whole because it is broken. */
export interface AgreementUnreadable {
  /** Absolute path of the level's `agreement.md`. */
  path: string;
  code: AgreementIssueCode;
}

export interface ComposedAgreement {
  position: string;
  /**
   * The root that writes and identity use: the nearest Agreement carrying
   * `root_node_id`, otherwise the Git root, otherwise the outermost Agreement
   * on the path. Null when no Agreement loads.
   */
  spaceRoot: string | null;
  /**
   * Every level in the frame, outermost first: each readable Agreement level
   * above the root, then every `_agent/` level from the root to the position.
   */
  stack: AgreementLevel[];
  /** Selected Agreements only, outermost first. */
  agreements: AgreementContextFile[];
  /** True when an Agreement sits inside the root: the Repo's own levels. */
  ownAgreement: boolean;
  /** Broken levels above the root, outermost first; never part of `issues`. */
  unreadable: AgreementUnreadable[];
  /** Root identity declared by the Agreement that established the ceiling. */
  rootNodeId?: string;
  /** Agreement reference declared by the Agreement that established the ceiling. */
  agreementReference?: string;
  /** Issues of the Repo's own levels (inside the root); any one fails assembly. */
  issues: AgreementIssue[];
}

interface ScannedLevel {
  dir: string;
  agentDir: string;
  agreementPath: string | null;
  agreementContent: string | null;
  rootNodeId?: string;
  agreementReference?: string;
  fullLoads: string[];
  issues: AgreementIssue[];
}

/**
 * Compose the Agreement frame along one position path.
 *
 * The root is chosen as before: a valid `root_node_id` on the nearest
 * Agreement, otherwise the Git root, otherwise the outermost Agreement found.
 * Every `_agent/` level from the root to the position is the Repo's own and
 * stays in the stack. Above the root, the walk continues to the filesystem
 * root and adds every Agreement it finds, outermost first, across repository
 * boundaries. A broken level above the root is left out whole and named in
 * `unreadable`; a broken own level is in `issues`.
 */
export async function composeAgreementAlongPath(
  position: string,
  repoRoot: string | null = null,
): Promise<ComposedAgreement> {
  const start = resolve(position);
  const boundary = repoRoot ? resolve(repoRoot) : null;
  const scanned: ScannedLevel[] = [];
  let identityRoot: string | null = null;
  let rootNodeId: string | undefined;

  let dir = start;
  while (true) {
    const level = await scanLevel(dir);
    if (level) {
      scanned.push(level);
      if (level.rootNodeId) {
        identityRoot = dir;
        rootNodeId = level.rootNodeId;
        break;
      }
    }

    if (boundary && dir === boundary) break;
    const parent = dirname(dir);
    if (parent === dir) break;
    // The root never rises above a canonical repository boundary.
    if (boundary && !isWithin(boundary, parent)) break;
    dir = parent;
  }

  const agreementLevels = scanned.filter((level) => level.agreementPath !== null);
  const ownRoot = identityRoot ?? boundary ?? agreementLevels.at(-1)?.dir ?? null;
  const own = ownRoot
    ? scanned.filter((level) => isWithin(ownRoot, level.dir)).reverse()
    : [];
  const ownAgreement = own.some((level) => level.agreementPath !== null);

  const issues = ownAgreement ? own.flatMap((level) => level.issues) : [];
  const ownStack: AgreementLevel[] = [];
  if (ownAgreement) {
    for (const level of own) {
      const files = await readLevelFiles(level, issues);
      ownStack.push({ dir: level.dir, agreementPath: level.agreementPath, files });
    }
  }

  const above = ownRoot ? await composeAbove(ownRoot) : { stack: [], unreadable: [] };
  const stack = [...above.stack, ...ownStack];
  const spaceRoot = ownAgreement ? ownRoot : above.stack.length ? ownRoot : null;
  const agreementReference = ownAgreement ? own[0]?.agreementReference : undefined;

  return {
    position: start,
    spaceRoot,
    stack,
    agreements: stack.flatMap((level) =>
      level.files.filter((file) => file.name === "agreement"),
    ),
    ownAgreement,
    unreadable: above.unreadable,
    ...(rootNodeId ? { rootNodeId } : {}),
    ...(agreementReference ? { agreementReference } : {}),
    issues,
  };
}

/**
 * Every Agreement above the root, to the filesystem root, outermost first.
 * Only a level with an `agreement.md` joins; one that is broken in any way an
 * own level fails assembly for is left out whole and named instead.
 */
async function composeAbove(
  root: string,
): Promise<{ stack: AgreementLevel[]; unreadable: AgreementUnreadable[] }> {
  const found: AgreementLevel[] = [];
  const broken: AgreementUnreadable[] = [];
  let dir = root;
  while (true) {
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
    const level = await scanLevel(dir);
    if (!level || level.agreementPath === null) continue;
    const levelIssues = [...level.issues];
    const conflict = level.rootNodeId
      ? await foundationIdentityConflict(level.agentDir, level.rootNodeId)
      : null;
    if (conflict) levelIssues.push(conflict);
    const files = levelIssues.length ? [] : await readLevelFiles(level, levelIssues);
    const first = levelIssues[0];
    if (first) broken.push({ path: level.agreementPath, code: first.code });
    else found.push({ dir: level.dir, agreementPath: level.agreementPath, files });
  }
  return { stack: found.reverse(), unreadable: broken.reverse() };
}

/** A `foundation.md` beside an Agreement that declares a different valid `root_node_id`. */
async function foundationIdentityConflict(
  agentDir: string,
  rootNodeId: string,
): Promise<AgreementIssue | null> {
  const content = await readRegularFile(join(agentDir, "foundation.md"));
  if (content === null) return null;
  const parsed = parseRootNodeId(parseFrontmatter(content)?.root_node_id);
  if (parsed.status !== "valid" || parsed.rootNodeId === rootNodeId) return null;
  return {
    path: agentDir,
    code: "root_node_id_conflict",
    detail: "foundation.md and agreement.md declare different root_node_id values",
  };
}

async function scanLevel(dir: string): Promise<ScannedLevel | null> {
  const agentDir = join(dir, "_agent");
  if (!(await isDirectory(agentDir))) return null;

  const agreementPath = join(agentDir, "agreement.md");
  const agreementContent = await readRegularFile(agreementPath);
  if (agreementContent === null && (await isRegularFile(agreementPath))) {
    // There, but it can't be read: the level is broken, not absent.
    return {
      dir,
      agentDir,
      agreementPath,
      agreementContent: null,
      fullLoads: [],
      issues: [
        {
          path: agreementPath,
          code: "agent_context_unreadable",
          detail: "agreement.md exists but can't be read",
        },
      ],
    };
  }
  if (agreementContent === null) {
    return {
      dir,
      agentDir,
      agreementPath: null,
      agreementContent: null,
      fullLoads: [],
      issues: [],
    };
  }

  const issues: AgreementIssue[] = [];
  const syntax = inspectFrontmatterSyntax(agreementContent);
  if (syntax.status === "malformed") {
    issues.push({
      path: agreementPath,
      code: "agreement_frontmatter_malformed",
      detail: syntax.message,
    });
    return {
      dir,
      agentDir,
      agreementPath,
      agreementContent,
      fullLoads: [],
      issues,
    };
  }

  const frontmatter = parseFrontmatter(agreementContent);
  let rootNodeId: string | undefined;
  if (frontmatter && "root_node_id" in frontmatter) {
    const parsed = parseRootNodeId(frontmatter.root_node_id);
    if (parsed.status === "valid") rootNodeId = parsed.rootNodeId;
    else {
      issues.push({
        path: agreementPath,
        code: "invalid_root_node_id",
        detail: parsed.status === "invalid" ? parsed.code : "absent root_node_id declaration",
      });
    }
  }

  let agreementReference: string | undefined;
  if (frontmatter && "agreement" in frontmatter) {
    if (typeof frontmatter.agreement === "string" && frontmatter.agreement.trim()) {
      agreementReference = frontmatter.agreement.trim();
    }
  }

  const fullLoads = parseFullLoads(frontmatter, agreementPath, issues);
  return {
    dir,
    agentDir,
    agreementPath,
    agreementContent,
    ...(rootNodeId ? { rootNodeId } : {}),
    ...(agreementReference ? { agreementReference } : {}),
    fullLoads,
    issues,
  };
}

function parseFullLoads(
  frontmatter: Record<string, unknown> | null,
  agreementPath: string,
  issues: AgreementIssue[],
): string[] {
  if (!frontmatter || !("context" in frontmatter)) return [];
  const context = frontmatter.context;
  if (!isRecord(context)) {
    issues.push({
      path: agreementPath,
      code: "invalid_context",
      detail: "`context` must be an object",
    });
    return [];
  }
  if (!("full" in context)) return [];
  if (!Array.isArray(context.full) || !context.full.every((value) => typeof value === "string")) {
    issues.push({
      path: agreementPath,
      code: "invalid_full_loads",
      detail: "`context.full` must be an array of Markdown basenames",
    });
    return [];
  }

  const names: string[] = [];
  const seen = new Set<string>();
  for (const value of context.full) {
    if (!isDirectMarkdownBasename(value) || value === "agreement.md" || value === "foundation.md") {
      issues.push({
        path: agreementPath,
        code: "invalid_full_load_path",
        detail: `invalid context.full path: ${value}`,
      });
      continue;
    }
    if (seen.has(value)) {
      issues.push({
        path: agreementPath,
        code: "duplicate_full_load",
        detail: `duplicate context.full path: ${value}`,
      });
      continue;
    }
    seen.add(value);
    names.push(value);
  }
  return names;
}

async function readLevelFiles(
  level: ScannedLevel,
  issues: AgreementIssue[],
): Promise<AgreementContextFile[]> {
  const files: AgreementContextFile[] = [];
  if (level.agreementPath && level.agreementContent !== null) {
    files.push({
      name: "agreement",
      path: level.agreementPath,
      sourcePosition: level.dir,
      content: level.agreementContent,
      representation: "full",
    });
  }

  let entries: Array<{ name: string; isFile: () => boolean }>;
  try {
    entries = await fs.readdir(level.agentDir, { withFileTypes: true });
  } catch (error) {
    issues.push({
      path: level.agentDir,
      code: "agent_context_unreadable",
      detail: error instanceof Error ? error.message : String(error),
    });
    return files;
  }

  const regularMarkdown = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();
  const available = new Set(regularMarkdown);
  for (const name of level.fullLoads) {
    if (!available.has(name)) {
      issues.push({
        path: join(level.agentDir, name),
        code: "missing_full_load",
        detail: `declared full load does not exist as a regular file: ${name}`,
      });
    }
  }

  for (const name of regularMarkdown) {
    if (name === "agreement.md" || name === "foundation.md") continue;
    const content = await readRegularFile(join(level.agentDir, name));
    if (content === null) {
      if (level.fullLoads.includes(name)) {
        issues.push({
          path: join(level.agentDir, name),
          code: "missing_full_load",
          detail: `declared full load became unavailable while reading: ${name}`,
        });
      }
      continue;
    }
    files.push({
      name: basename(name, ".md"),
      path: join(level.agentDir, name),
      sourcePosition: level.dir,
      content,
      representation: level.fullLoads.includes(name) ? "full" : "summary",
    });
  }
  return files;
}

function isDirectMarkdownBasename(value: string): boolean {
  return (
    value.length > 3 &&
    value.endsWith(".md") &&
    value === basename(value) &&
    !value.includes("/") &&
    !value.includes("\\") &&
    !value.includes(":") &&
    !/[*!?\[\]{}]/.test(value) &&
    value !== ".md" &&
    value !== "..md"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isWithin(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel === "" || (!rel.startsWith("..") && !rel.split(sep).includes(".."));
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await fs.lstat(path)).isDirectory();
  } catch {
    return false;
  }
}

async function isRegularFile(path: string): Promise<boolean> {
  try {
    return (await fs.lstat(path)).isFile();
  } catch {
    return false;
  }
}

async function readRegularFile(path: string): Promise<string | null> {
  try {
    if (!(await fs.lstat(path)).isFile()) return null;
    return await fs.readFile(path, "utf-8");
  } catch {
    return null;
  }
}
