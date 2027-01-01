import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path";
import {
  assembleContentFocus,
  assembleContentTree,
  renderContentFocus,
  type AssembleContentFocusOpts,
  type ContentFocusDiagnostic,
  type ContentFocusManifest,
} from "./awareness.js";
import { parseFrontmatter, stripFrontmatter } from "./frontmatter.js";
import { type ThreadPost, type ThreadPostFieldWarning } from "./threads.js";
import { parseEntry, readsTime, resolveEntryById, type TimeKeeping, type WrittenBy } from "./time.js";
import {
  inspectMarkdown,
  summarizeMarkdown,
  type MarkdownHeading,
} from "./markdown-inspection.js";
import {
  MAP_DEPTHS,
  parseMap,
  type MapAddressMember,
  type MapBlock,
  type MapDepth,
  type MapDisclosure,
  type MapMember,
  type MapPositionMember,
} from "./maps.js";
import { classifyRepositoryPath } from "./repository-path.js";
import { readRepositoryImage } from "./repository-image.js";
import { printedLine, printedLines } from "./printed-text.js";
import { parseAbout, readMapFromOthers } from "./map-about.js";
import type { RepositoryImageMediaType, RepositoryImageProblemCode } from "./assets.js";
import type { ContentRepresentation, ContractSource } from "./agreement.js";

export interface AssembleContentLookOpts {
  /** Absolute or cwd-relative local Markdown file or Content directory. */
  position: string;
  /** Requested representation. Defaults to summary. */
  depth?: MapDepth;
  /** Explicit reference frame when both Foundation and Agreement resolve. */
  contractSource?: ContractSource;
  /** Reference Agreement representation. Default summary; full loads the nearest Agreement in full. */
  agreement?: ContentRepresentation;
  /** Cap on contract, skill, and directory-child summaries. Default: 200 characters. */
  summaryExcerptLength?: number;
  /** Legacy soft cap on direct directory children. Default: 50. */
  maxChildren?: number;
  /** Direct child handles on this page (alias of maxChildren). */
  limit?: number;
  /** Exclusive child filename; pass the prior page's nextCursor here. */
  since?: string;
  /** Default older (producer order); newer reverses that order. */
  order?: "older" | "newer";
  /** Select one post by full msg_ id or a unique eight-hex msg_ shorthand. */
  postId?: string;
  /**
   * The authors on the person's own side: the person and their own agents, as the host names them.
   * When given, the Map carried by an entry whose `author` is not among them is read as a list from
   * others (`schema/map-about.md`): handles only, names one line and marked `by_others`. Absent, every
   * target is read as the person's own, which is right for the files of their own Space.
   */
  ownSide?: readonly string[];
}

/**
 * A Thread post's own identity, as its frontmatter declares it: the id a reply, a supersedes or a
 * `--post` names, the post's kind (default `post`), its author when it claims one, and the firefly that
 * wrote it when it names one. Present only for a post that parses; a filename is never turned into an id.
 */
export interface ContentLookPostHandle {
  id: string;
  kind: string;
  author?: string;
  /**
   * The firefly that wrote it for its `author`; `null` when the post carries a `written_by` that can't be
   * read, so a reader never takes the author alone for the writer. Absent when the post carries none.
   */
  written_by?: WrittenBy | null;
}

export interface ContentLookDirectoryChild {
  kind: "directory" | "markdown";
  name: string;
  /** Repository-relative or reference-root-relative portable position. */
  position: string;
  summary?: string;
  markdownFiles?: number;
  /** A Thread folder's post child: its id, kind, author and writer. */
  post?: ContentLookPostHandle;
}

export interface ContentLookSectionChild extends MarkdownHeading {
  kind: "section";
  name: string;
}

export type ContentLookChild = ContentLookDirectoryChild | ContentLookSectionChild;

/** Rootless local projection. A consumer adds root ordinal 0 only after it has a safe pinned root. */
export interface ContentLookProjectedMember extends Record<string, unknown> {
  position: string;
  depth: MapDepth;
  disclosure?: MapDisclosure;
}

export interface ContentLookTarget {
  placement: "history";
  /** Canonical absolute local target. Never part of a portable Map. */
  path: string;
  /** Repository-relative, or reference-root-relative, portable position. */
  position: string;
  kind: "directory" | "markdown";
  depth: MapDepth;
  /** Hash of exactly the target representation returned at this rung. */
  revision: string;
  name: string;
  /** Present from summary upward; null means the target declares no summary. */
  summary?: string | null;
  /** Present at surface, and at full. Null means a directory has no README surface. */
  surface?: string | null;
  /** Present at children; also present at full for directories. */
  children?: ContentLookChild[];
  /** Direct children after this page, when any remain. */
  omittedChildren?: number;
  /** Directory child page, only at children/full. Cursor is the last shown child filename. */
  page?: { total: number; shown: number; order: "older" | "newer"; nextCursor?: string };
  /** Post diagnostics, with authored position, even when the post cannot be parsed. */
  warnings?: Array<ThreadPostFieldWarning & { post: string }>;
  /** A Thread post target's id, kind, author and writer, at every rung. */
  post?: ContentLookPostHandle;
  /**
   * The repository root's identity image (README.md `image:`), from summary upward.
   * Absent when none is declared; a declared image that can't be shown is a
   * `problem`, never a failed look.
   */
  image?: ContentLookImage;
  /**
   * What the target says it is about, as authored (`about`, else the legacy single `attached_to`),
   * from summary upward. Absent when it declares none: such a Note is about itself.
   */
  about?: string[];
  /** The valid Map the target carries, from summary upward; its block at children and full. */
  map?: ContentLookCarriedMap;
  /** The target in Map member vocabulary, without fabricating a root ordinal. */
  member: ContentLookProjectedMember;
}

export type ContentLookImage =
  | { status: "ok"; path: string; mediaType: RepositoryImageMediaType }
  | { status: "problem"; code: RepositoryImageProblemCode; declared?: string; message: string };

/**
 * The valid Map a Markdown target (or a folder's README) carries: how many roots and members from
 * `summary` upward, and the block itself at `children` and `full`. A Map is about what its carrier
 * is about (`schema/map-about.md`); the look reports it and resolves nothing.
 */
export interface ContentLookCarriedMap {
  roots: number;
  members: number;
  block?: MapBlock;
  /** The Map was posted by someone not on the person's own side: read as a list, never reach. */
  by_others?: true;
}

export interface ContentLookManifest {
  status: "ok";
  kind: "content-look";
  contractRole: "reference";
  /** Applicable target frame with its ambient tree removed; reference only. */
  reference: ContentFocusManifest;
  target: ContentLookTarget;
}

export interface ContentLookDiagnostic extends Omit<ContentFocusDiagnostic, "kind"> {
  kind: "content-look";
}

export interface ContentLookPostDiagnostic {
  status: "unresolved" | "ambiguous" | "invalid_post_scope";
  kind: "content-look";
  contractRole: "reference";
  postId: string;
  position: string;
  reason: string;
}

export type ContentLookResult = ContentLookManifest | ContentLookDiagnostic | ContentLookPostDiagnostic;

/**
 * Read one local Content target at one canonical Map rung.
 *
 * The enclosing Foundation/Agreement frame is assembled through Content focus,
 * then fixed as reference context with its ambient tree removed. The requested
 * target is the only Content projection deepened by this operation. No caller
 * contract, working directory, Git state, or filesystem content is mutated.
 */
export async function assembleContentLook(
  opts: AssembleContentLookOpts,
): Promise<ContentLookResult | null> {
  const depth = opts.depth ?? "summary";
  if (opts.limit !== undefined && opts.maxChildren !== undefined && opts.limit !== opts.maxChildren) {
    throw new RangeError("Use limit or maxChildren for a directory page, not conflicting caps.");
  }
  const cap = opts.limit ?? opts.maxChildren ?? 50;
  if (!Number.isSafeInteger(cap) || cap < 0) throw new RangeError(opts.limit === undefined
    ? "Content look maxChildren must be a non-negative integer"
    : "Directory look limit must be a non-negative safe integer.");
  if (opts.order !== undefined && opts.order !== "older" && opts.order !== "newer") throw new RangeError("Directory order must be older or newer.");
  const cursor = opts.since;
  if (!MAP_DEPTHS.includes(depth)) {
    throw new RangeError(`Content look depth must be one of: ${MAP_DEPTHS.join(", ")}`);
  }

  const requested = resolve(opts.position);
  const path = await fs.realpath(requested);
  const stat = await fs.stat(path);
  const kind = stat.isDirectory()
    ? "directory"
    : stat.isFile() && extname(path).toLowerCase() === ".md"
      ? "markdown"
      : null;
  if (!kind) return null;

  const framePosition = kind === "directory" ? path : dirname(path);
  const focusOpts: AssembleContentFocusOpts = {
    position: framePosition,
    ...(opts.contractSource ? { contractSource: opts.contractSource } : {}),
    ...(opts.agreement ? { agreement: opts.agreement } : {}),
    ...(opts.summaryExcerptLength !== undefined
      ? { summaryExcerptLength: opts.summaryExcerptLength }
      : {}),
    treeMaxEntries: 0,
  };
  const focused = await assembleContentFocus(focusOpts);
  if (!focused) return null;
  if (focused.status !== "ok") return { ...focused, kind: "content-look" };

  const base = focused.position.repoRoot ?? focused.spaceRoot;
  const position = portablePosition(base, path);
  if (!isLookTarget(position, kind, focused.position.repoRoot !== null)) return null;
  if (opts.postId !== undefined) {
    if (cursor !== undefined || opts.order !== undefined || opts.limit !== undefined || opts.maxChildren !== undefined) {
      throw new RangeError("One post-id look cannot also page directory children.");
    }
    const selected = await selectThreadPost(path, position, kind, opts.postId);
    if (selected.status !== "resolved") {
      return { status: selected.status, kind: "content-look", contractRole: "reference",
        postId: opts.postId, position, reason: selected.reason };
    }
    return assembleContentLook({ position: selected.path, depth,
      ...(opts.contractSource ? { contractSource: opts.contractSource } : {}),
      ...(opts.agreement ? { agreement: opts.agreement } : {}),
      ...(opts.summaryExcerptLength !== undefined ? { summaryExcerptLength: opts.summaryExcerptLength } : {}) });
  }
  if ((cursor !== undefined || opts.order !== undefined || opts.limit !== undefined) &&
      (kind !== "directory" || (depth !== "children" && depth !== "full"))) {
    throw new RangeError("limit, since and order require a directory at children or full depth.");
  }

  const target = kind === "markdown"
    ? await readMarkdownTarget(path, position, depth, opts.ownSide)
    : await readDirectoryTarget(
        path,
        position,
        depth,
        cap,
        opts.summaryExcerptLength ?? 200,
        cursor,
        opts.order ?? "older",
      );

  return {
    status: "ok",
    kind: "content-look",
    contractRole: "reference",
    reference: { ...focused, tree: null },
    target,
  };
}

/**
 * Does this directory keep time by its own Agreement (`keeps_time: true` in `_agent/agreement.md`)?
 * A missing or unreadable Agreement, or any value but the boolean `true`, is no.
 */
async function keepsTimeByAgreement(dirPath: string): Promise<boolean> {
  try {
    const content = await fs.readFile(join(dirPath, "_agent", "agreement.md"), "utf-8");
    return readsTime(parseFrontmatter(content)).keeps;
  } catch {
    return false;
  }
}

/**
 * Resolve one entry only inside the caller-selected Thread, declared folder or root, never by
 * scanning another Space.
 */
async function selectThreadPost(
  path: string, position: string, kind: "directory" | "markdown", postId: string,
): Promise<{ status: "resolved"; path: string } | { status: "unresolved" | "ambiguous" | "invalid_post_scope"; reason: string }> {
  const threadFolder = kind === "directory" && isThreadFolderPosition(position);
  const rootScope = kind === "directory" && (position === "." || position === "_threads");
  const declared = kind === "directory" && !threadFolder && !rootScope && !isAgentPosition(position) &&
    await keepsTimeByAgreement(path);
  if (!threadFolder && !rootScope && !declared) {
    return { status: "invalid_post_scope", reason: "Select a Thread folder, a folder whose Agreement keeps time, _threads, or this repository root for a post id." };
  }
  const folders: Array<{ path: string; portable: string; keeping: TimeKeeping }> = threadFolder
    ? [{ path, portable: `_threads/${basename(path)}`, keeping: "placement" }]
    : declared
      ? [{ path, portable: position, keeping: "agreement" }]
      : await fs.readdir(position === "_threads" ? path : join(path, "_threads"), { withFileTypes: true })
        .then((entries) => entries.filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
          .map((entry) => ({
            path: join(position === "_threads" ? path : join(path, "_threads"), entry.name),
            portable: `_threads/${entry.name}`,
            keeping: "placement" as TimeKeeping,
          })))
        .catch((error: NodeJS.ErrnoException) => { if (error.code === "ENOENT") return []; throw error; });
  const candidates: Array<{ path: string; id: string }> = [];
  const paths = new Map<string, string>();
  for (const folder of folders) {
    const entries = await fs.readdir(folder.path, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || entry.name.startsWith(".") || entry.name === "README.md" || !entry.name.endsWith(".md")) continue;
      const file = join(folder.path, entry.name);
      const portable = joinPortable(folder.portable, entry.name);
      const parsed = parseEntry(await fs.readFile(file, "utf8"), portable, { keeping: folder.keeping });
      if (parsed.status === "valid") {
        candidates.push({ path: portable, id: parsed.post.id });
        paths.set(portable, file);
      }
    }
  }
  const selected = resolveEntryById(postId, candidates);
  return selected.status === "resolved" ? { status: "resolved", path: paths.get(selected.post.path)! }
    : { status: selected.status, reason: selected.status === "ambiguous"
      ? `${postId} names several posts in the selected root; use a full id or narrower Thread folder.`
      : `${postId} is not a readable post in the selected root or Thread.` };
}

function pageNames(names: string[], limit: number, cursor: string | undefined, order: "older" | "newer") {
  const ordered = order === "newer" ? [...names].reverse() : names;
  const after = cursor === undefined ? -1 : ordered.indexOf(cursor);
  if (cursor !== undefined && after < 0) throw new RangeError(`Child cursor ${JSON.stringify(cursor)} is not in this directory. Re-read the first page.`);
  const start = after + 1;
  const shown = ordered.slice(start, start + limit);
  const remaining = ordered.length - start - shown.length;
  return { shown, remaining, page: { total: ordered.length, shown: shown.length, order,
    ...(remaining && shown.length ? { nextCursor: shown.at(-1)! } : {}) } };
}

/**
 * How much of the reference frame a look carries. `full` is the whole frame: the Focus lines, every
 * Agreement in scope and every skill. `short` keeps the nearest Agreement and counts the rest.
 */
export type ContentLookFrame = "short" | "full";

export interface RenderContentLookOpts {
  /** Defaults to `full`: the frame as the protocol has always rendered it. */
  frame?: ContentLookFrame;
}

/** What a short frame left out, counted: contract entries beside the nearest, and skills. */
export interface ContentLookOmitted {
  contract: number;
  skills: number;
}

/**
 * The short reference frame of a look: the nearest Agreement kept (or, for a Foundation read, the
 * Foundation), every other contract entry and every skill dropped from `reference` and counted.
 * The target is untouched, so its revision is the same at either frame. Pure.
 */
export function shortContentLook(result: ContentLookManifest): { result: ContentLookManifest; omitted: ContentLookOmitted } {
  const { contract, skills } = result.reference;
  const nearest = nearestTerms(contract);
  const kept = nearest ? [nearest] : [];
  return {
    result: { ...result, reference: { ...result.reference, contract: kept, skills: [] } },
    omitted: { contract: contract.length - kept.length, skills: skills.length },
  };
}

function nearestTerms<T extends { name: string }>(contract: T[]): T | undefined {
  // The shallowest level is listed first, so the nearest Agreement is the last one named so. That order is
  // the Content frame's own (`assembleContentFocus` walks from the space root down to the target), and the
  // unit test "renders a short frame" fails if it ever changes.
  for (const name of ["agreement", "foundation"]) {
    for (let index = contract.length - 1; index >= 0; index--) if (contract[index]!.name === name) return contract[index];
  }
  return undefined;
}

/**
 * Render the reference frame followed by exactly one target representation. With `frame: "short"`
 * the frame is the nearest terms to read before writing and a line counting what the full frame
 * holds; the target block stays as it is, without its `placement` line, which names where the text
 * sits in a prompt and says nothing about Git.
 */
export function renderContentLook(result: ContentLookResult, opts: RenderContentLookOpts = {}): string {
  if ("postId" in result) {
    return `Look: ${printedLine(result.position)}\n  post: ${printedLine(result.postId)}\n  status: ${result.status} — ${printedLine(result.reason)}`;
  }
  if (result.status !== "ok") {
    return renderContentFocus({ ...result, kind: "content-focus" });
  }
  if (opts.frame === "short") {
    const { result: short, omitted } = shortContentLook(result);
    const frame = renderShortFrame(short.reference, omitted);
    const target = renderTarget(short.target, { placement: false });
    return frame ? `${frame}\n\n${target}` : target;
  }
  const reference = renderContentFocus(result.reference);
  const target = renderTarget(result.target);
  return reference ? `${reference}\n\n${target}` : target;
}

/** `reference` is the result of `shortContentLook`: its contract holds at most the one nearest entry. */
function renderShortFrame(reference: ContentFocusManifest, omitted: ContentLookOmitted): string {
  const lines: string[] = [];
  const nearest = reference.contract[0];
  const agreement = nearest?.name === "agreement";
  if (nearest) {
    const where = printedLine(relative(reference.spaceRoot, nearest.path).split(sep).join("/"));
    // Asked for in full and not printed here: say so, or the reader is told to read what it believes it already has.
    if (nearest.representation === "full") lines.push(`Loaded in full, not printed at this frame: ${where}. Look at it to read it.`);
    else lines.push(`Terms here (reference, not yours): ${where}${agreement ? " — read it in full before writing here." : "."}`);
  }
  const kind = agreement ? "Agreement" : "contract file";
  const behind = [
    omitted.contract > 0 ? `${omitted.contract} more ${kind}${omitted.contract === 1 ? "" : "s"}` : "",
    omitted.skills > 0 ? `${omitted.skills} skill${omitted.skills === 1 ? "" : "s"}` : "",
  ].filter(Boolean);
  if (behind.length) lines.push(`Behind frame full: ${behind.join(", ")}, and the Focus lines.`);
  return lines.join("\n");
}

async function readMarkdownTarget(
  path: string,
  position: string,
  depth: MapDepth,
  ownSide?: readonly string[],
): Promise<ContentLookTarget> {
  const source = await fs.readFile(path, "utf-8");
  const isPost = isThreadPostPosition(position);
  // A file in a folder whose Agreement keeps time is an entry when it declares an id, else a Note.
  const keeping: TimeKeeping | undefined = isPost ? "placement"
    : !isAgentPosition(position) && basename(path) !== "README.md" && await keepsTimeByAgreement(dirname(path))
      ? "agreement" : undefined;
  const frontmatter = parseFrontmatter(source);
  let name: string;
  let summary: string | null;
  let warnings: ContentLookTarget["warnings"];
  let post: ContentLookPostHandle | undefined;

  const postResult = keeping ? parseEntry(source, position, { keeping }) : undefined;
  if (postResult && postResult.status !== "note") {
    if (postResult.status === "valid") {
      name = nonEmptyString(postResult.post.frontmatter.name) ??
        nonEmptyString(postResult.post.id) ??
        basename(path, extname(path));
      summary = nonEmptyString(postResult.post.frontmatter.summary) ??
        summarizeMarkdown(source);
      warnings = postResult.post.warnings?.map((warning) => ({ post: position, ...warning }));
      post = postHandle(postResult.post);
    } else {
      name = nonEmptyString(frontmatter?.name) ?? basename(path, extname(path));
      summary = summarizeMarkdown(source);
      warnings = postResult.issues.map((warning) => ({ post: position, field: "frontmatter", warning }));
    }
  } else {
    name = nonEmptyString(frontmatter?.name) ?? basename(path, extname(path));
    summary = summarizeMarkdown(source);
  }

  const target = baseTarget(path, position, "markdown", depth, name, summary);
  if (warnings?.length) target.warnings = warnings;
  if (post) target.post = post;
  // An entry by someone not on the person's own side carries a Map that is read as a list from others.
  const fromOthers = ownSide !== undefined && post !== undefined && !(post.author !== undefined && ownSide.includes(post.author));
  describeCarried(target, frontmatter, fromOthers);

  if (depth === "surface" || depth === "full") {
    target.surface = stripFrontmatter(source);
  } else if (depth === "children") {
    const outline = inspectMarkdown(source, { mode: "outline" });
    target.children = outline.mode === "outline"
      ? outline.headings.map((heading) => ({ ...heading, kind: "section", name: heading.text }))
      : [];
  }

  return finishTarget(target);
}

async function readDirectoryTarget(
  path: string,
  position: string,
  depth: MapDepth,
  maxChildren: number,
  summaryExcerptLength: number,
  cursor?: string,
  order: "older" | "newer" = "older",
): Promise<ContentLookTarget> {
  if (!Number.isInteger(maxChildren) || maxChildren < 0) {
    throw new RangeError("Content look maxChildren must be a non-negative integer");
  }

  const isThreadFolder = isThreadFolderPosition(position);
  const isAgentDir = isAgentPosition(position);
  // A folder whose own Agreement keeps time is read like a Thread folder; its files without an id are Notes.
  const keeping: TimeKeeping | undefined = isThreadFolder ? "placement"
    : !isAgentDir && position !== "." && await keepsTimeByAgreement(path) ? "agreement" : undefined;

  if (keeping) {
    const readme = await readDirectoryReadme(path);
    const readmeFm = readme.content === null ? null : parseFrontmatter(readme.content);
    const readmeSummary = readme.content === null ? null : summarizeMarkdown(readme.content);

    let agreementFm: Record<string, unknown> | null = null;
    let agreementSummary: string | null = null;
    try {
      const agreementPath = join(path, "_agent", "agreement.md");
      const agreementContent = await fs.readFile(agreementPath, "utf-8");
      agreementFm = parseFrontmatter(agreementContent);
      agreementSummary = summarizeMarkdown(agreementContent);
    } catch {}

    const name = nonEmptyString(readmeFm?.name) ??
      nonEmptyString(agreementFm?.name)?.replace(/^(Agreement|Foundation)\s*[—–-]\s*/i, "").trim() ??
      basename(path);
    const summary = (readme.content !== null ? readmeSummary : null) ??
      (agreementFm !== null ? (nonEmptyString(agreementFm.summary) ?? agreementSummary) : null);

    const target = baseTarget(path, position, "directory", depth, name, summary);

    if (depth === "surface" || depth === "full") {
      target.surface = readme.content === null ? null : stripFrontmatter(readme.content);
    }
    if (depth === "children" || depth === "full") {
      let entries: Array<{ name: string; isDir: boolean }> = [];
      try {
        const dirents = await fs.readdir(path, { withFileTypes: true });
        entries = dirents.map((e) => ({ name: e.name, isDir: e.isDirectory() }));
      } catch {}

      const postFiles = entries
        .filter((e) => !e.isDir && e.name.endsWith(".md") && e.name !== "README.md" && !e.name.startsWith("."))
        .map((e) => e.name)
        .sort();

      const selected = pageNames(postFiles, maxChildren, cursor, order);
      const children: ContentLookDirectoryChild[] = [];
      const warnings: NonNullable<ContentLookTarget["warnings"]> = [];
      for (const fileName of selected.shown) {
        const postPath = join(path, fileName);
        try {
          const content = await fs.readFile(postPath, "utf-8");
          const postResult = parseEntry(content, joinPortable(position, fileName), { keeping });
          let postName: string;
          let postSummary: string | undefined;
          let post: ContentLookPostHandle | undefined;
          if (postResult.status === "note") {
            // An ordinary Note in a folder that keeps time: listed, outside the timeline, no diagnostic.
            const fm = parseFrontmatter(content);
            postName = nonEmptyString(fm?.name) ?? basename(fileName, ".md");
            postSummary = (fm?.summary ? String(fm.summary) : summarizeMarkdown(content)) || undefined;
          } else if (postResult.status === "valid") {
            warnings.push(...(postResult.post.warnings ?? []).map((warning) => ({ post: joinPortable(position, fileName), ...warning })));
            postName = nonEmptyString(postResult.post.frontmatter.name) ??
              nonEmptyString(postResult.post.id) ??
              basename(fileName, ".md");
            postSummary = nonEmptyString(postResult.post.frontmatter.summary) ??
              (summarizeMarkdown(content) || undefined);
            post = postHandle(postResult.post);
          } else {
            warnings.push(...postResult.issues.map((warning) => ({ post: joinPortable(position, fileName), field: "frontmatter", warning })));
            const fm = parseFrontmatter(content);
            postName = nonEmptyString(fm?.name) ?? basename(fileName, ".md");
            postSummary = (fm?.summary ? String(fm.summary) : summarizeMarkdown(content)) || undefined;
          }
          children.push({
            kind: "markdown",
            name: postName,
            position: joinPortable(position, fileName),
            ...(postSummary ? { summary: postSummary } : {}),
            ...(post ? { post } : {}),
          });
        } catch {
          children.push({
            kind: "markdown",
            name: basename(fileName, ".md"),
            position: joinPortable(position, fileName),
          });
        }
      }

      target.children = children;
      target.page = selected.page;
      if (warnings.length) target.warnings = warnings;
      if (selected.remaining) target.omittedChildren = selected.remaining;
    }

    return finishTarget(target);
  }

  if (isAgentDir) {
    const readme = await readDirectoryReadme(path);
    const frontmatter = readme.content === null ? null : parseFrontmatter(readme.content);
    const name = nonEmptyString(frontmatter?.name) ?? basename(path);
    const summary = readme.content === null ? null : summarizeMarkdown(readme.content);
    const target = baseTarget(path, position, "directory", depth, name, summary);

    if (depth === "surface" || depth === "full") {
      target.surface = readme.content === null ? null : stripFrontmatter(readme.content);
    }
    if (depth === "children" || depth === "full") {
      let entries: Array<{ name: string; isDir: boolean }> = [];
      try {
        const dirents = await fs.readdir(path, { withFileTypes: true });
        entries = dirents.map((e) => ({ name: e.name, isDir: e.isDirectory() }));
      } catch {}

      const files = entries
        .filter((e) => !e.name.startsWith(".") && e.name !== "README.md")
        .sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
      const selected = pageNames(files.map((entry) => entry.name), maxChildren, cursor, order);
      const byName = new Map(files.map((entry) => [entry.name, entry]));

      const children: ContentLookDirectoryChild[] = [];
      for (const childName of selected.shown) {
        const entry = byName.get(childName)!;
        const entryPath = join(path, entry.name);
        if (entry.isDir) {
          children.push({
            kind: "directory",
            name: entry.name,
            position: joinPortable(position, entry.name),
          });
        } else {
          let childSummary: string | undefined;
          let childName = entry.name;
          if (entry.name.endsWith(".md")) {
            try {
              const content = await fs.readFile(entryPath, "utf-8");
              const fm = parseFrontmatter(content);
              childName = nonEmptyString(fm?.name) ?? basename(entry.name, ".md");
              childSummary = (fm?.summary ? String(fm.summary) : summarizeMarkdown(content)) || undefined;
            } catch {}
          }
          children.push({
            kind: "markdown",
            name: childName,
            position: joinPortable(position, entry.name),
            ...(childSummary ? { summary: childSummary } : {}),
          });
        }
      }

      target.children = children;
      target.page = selected.page;
      if (selected.remaining) target.omittedChildren = selected.remaining;
    }

    return finishTarget(target);
  }

  const readme = await readDirectoryReadme(path);
  const frontmatter = readme.content === null ? null : parseFrontmatter(readme.content);
  const name = nonEmptyString(frontmatter?.name) ?? basename(path);
  const summary = readme.content === null ? null : summarizeMarkdown(readme.content);
  const target = baseTarget(path, position, "directory", depth, name, summary);
  // A folder's README carries the folder's own Map and says what the folder is about.
  describeCarried(target, frontmatter);

  // Only the root README names the repository's image.
  if (position === "." && depth !== "name") {
    const image = await readRepositoryImage(path);
    if (image.status === "ok") target.image = { status: "ok", path: image.image.path, mediaType: image.image.mediaType };
    else if (image.status === "problem") {
      target.image = { status: "problem", code: image.code, ...(image.declared !== undefined ? { declared: image.declared } : {}), message: image.message };
    }
  }

  if (depth === "surface" || depth === "full") {
    target.surface = readme.content === null ? null : stripFrontmatter(readme.content);
  }
  if (depth === "children" || depth === "full") {
    const tree = await assembleContentTree({
      position: path,
      depth: 1,
      maxEntries: maxChildren,
      summaryExcerptLength,
      page: { ...(cursor !== undefined ? { cursor } : {}), order, excludeReadme: true },
    });
    const entries = tree?.entries ?? [];
    target.children = entries.map((entry) => ({
      kind: entry.kind,
      name: entry.name,
      position: joinPortable(position, entry.name),
      ...(entry.summary ? { summary: entry.summary } : {}),
      ...(entry.markdownFiles !== undefined ? { markdownFiles: entry.markdownFiles } : {}),
    }));
    target.page = tree?.page ?? { total: 0, shown: 0, order };
    if (tree?.omittedEntries) target.omittedChildren = tree.omittedEntries;
  }

  return finishTarget(target);
}

function baseTarget(
  path: string,
  position: string,
  kind: "directory" | "markdown",
  depth: MapDepth,
  name: string,
  summary: string | null,
): ContentLookTarget {
  const disclosure: MapDisclosure = { name };
  const target: ContentLookTarget = {
    placement: "history",
    path,
    position,
    kind,
    depth,
    revision: "",
    name,
    member: { position, depth, disclosure },
  };
  if (depth !== "name") {
    target.summary = summary;
    if (summary !== null) disclosure.summary = summary;
  }
  return target;
}

function finishTarget(target: ContentLookTarget): ContentLookTarget {
  const represented = {
    kind: target.kind,
    name: target.name,
    ...(target.summary !== undefined ? { summary: target.summary } : {}),
    ...(target.surface !== undefined ? { surface: target.surface } : {}),
    ...(target.children !== undefined ? { children: target.children } : {}),
    ...(target.omittedChildren !== undefined ? { omittedChildren: target.omittedChildren } : {}),
    ...(target.page !== undefined ? { page: target.page } : {}),
    ...(target.warnings !== undefined ? { warnings: target.warnings } : {}),
    ...(target.post !== undefined ? { post: target.post } : {}),
    ...(target.image !== undefined ? { image: target.image } : {}),
    ...(target.about !== undefined ? { about: target.about } : {}),
    ...(target.map !== undefined ? { map: target.map } : {}),
  };
  target.revision = contentRevision(JSON.stringify(represented));
  return target;
}

/**
 * What a Markdown target says it is about and the Map it carries, from summary upward. A malformed
 * `about` or `map` is a warning naming the field, never a failed look; a warning the entry reader
 * already raised for the same field is not raised twice.
 */
function describeCarried(target: ContentLookTarget, frontmatter: Record<string, unknown> | null, fromOthers = false): void {
  if (target.depth === "name" || !frontmatter) return;
  const warnings: NonNullable<ContentLookTarget["warnings"]> = [];
  const about = parseAbout(frontmatter);
  if (about.status === "valid" && about.links.length) {
    target.about = about.links.map((link) => link.raw ?? `${link.kind}:${link.value}`);
  }
  for (const warning of about.warnings) warnings.push({ post: target.position, ...warning });
  if ("map" in frontmatter) {
    const parsed = parseMap(frontmatter.map);
    if (parsed.status === "valid") {
      const read = fromOthers ? readMapFromOthers(parsed.map) : { map: parsed.map, warnings: [] };
      target.map = {
        roots: read.map.roots.length,
        members: read.map.members.length,
        ...(target.depth === "children" || target.depth === "full" ? { block: read.map } : {}),
        ...(fromOthers ? { by_others: true as const } : {}),
      };
      for (const warning of read.warnings) warnings.push({ post: target.position, field: `map.${warning.field}`, warning: warning.warning });
    } else if (parsed.status === "invalid") {
      warnings.push({ post: target.position, field: "map", warning: "invalid_map" });
    }
  }
  // The entry reader names a malformed field with its own code (`invalid_map_type`, …); one field, one warning.
  const fresh = warnings.filter((warning) =>
    !target.warnings?.some((known) => known.post === warning.post && known.field === warning.field));
  if (fresh.length) target.warnings = [...(target.warnings ?? []), ...fresh];
}

/** One member of a carried Map as a line: where it points, its ceiling, and what the curator or the reader said of it. */
function renderMapMember(member: MapMember, roots: MapBlock["roots"]): string {
  let where: string;
  if ("position" in member) {
    const positioned = member as MapPositionMember;
    const root = roots[positioned.root];
    where = `@${root?.root_node_id ?? root?.name ?? positioned.root}//${positioned.position === "." ? "" : positioned.position}`;
  } else {
    where = String((member as MapAddressMember).address);
  }
  const depth = typeof member.depth === "string" ? ` (${member.depth})` : "";
  const name = nonEmptyString(member.name) ?? nonEmptyString(member.disclosure?.name);
  const summary = nonEmptyString(member.summary) ?? nonEmptyString(member.disclosure?.summary);
  return `  ${printedLine(`${where}${depth}${name ? ` ${name}` : ""}${summary ? ` — ${summary}` : ""}`)}`;
}

async function readDirectoryReadme(
  path: string,
): Promise<{ exists: boolean; content: string | null }> {
  const readme = join(path, "README.md");
  try {
    const stat = await fs.lstat(readme);
    if (!stat.isFile()) return { exists: true, content: null };
    return { exists: true, content: await fs.readFile(readme, "utf-8") };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { exists: false, content: null };
    }
    throw error;
  }
}

function postHandle(post: ThreadPost): ContentLookPostHandle {
  const author = nonEmptyString(post.frontmatter.author);
  const carried = post.frontmatter.written_by !== undefined && post.frontmatter.written_by !== null;
  return { id: post.id, kind: post.kind, ...(author ? { author } : {}), ...(carried ? { written_by: post.writtenBy ?? null } : {}) };
}

/** `msg_… · kind · writer`: what a reader needs to cite the post, and not to take a firefly's words for its person's. */
function renderPostHandle(post: ContentLookPostHandle): string {
  const firefly = post.written_by === undefined ? undefined : post.written_by?.name ?? "unknown writer";
  const writer = firefly && post.author ? `${firefly}, for ${post.author}` : firefly ?? post.author;
  return [post.id, post.kind, ...(writer ? [writer] : [])].join(" · ");
}

function renderTarget(target: ContentLookTarget, opts: { placement?: boolean } = {}): string {
  // Every row that carries authored text goes through `row`: one line, two spaces in. The Surface is four in.
  const row = (text: string) => `  ${printedLine(text)}`;
  const lines = [
    "Look:",
    row(`position: ${target.position}`),
    `  kind: ${target.kind}`,
    `  depth: ${target.depth}`,
    `  revision: ${target.revision}`,
    ...(opts.placement === false ? [] : ["  placement: history"]),
    row(`name: ${target.name}`),
  ];
  if (target.post) lines.push(row(`post: ${renderPostHandle(target.post)}`));
  if ("summary" in target) lines.push(row(`summary: ${target.summary ?? "(none)"}`));
  if (target.image?.status === "ok") lines.push(row(`image: ${target.image.path} (${target.image.mediaType})`));
  else if (target.image) lines.push(row(`image: not shown (${target.image.code}): ${target.image.message}`));
  if (target.about) lines.push(row(`about: ${target.about.join(", ")}`));
  if (target.map) lines.push(`  map: ${target.map.members} ${target.map.members === 1 ? "member" : "members"}, ${target.map.roots} ${target.map.roots === 1 ? "root" : "roots"}${target.map.by_others ? ", by others" : ""}`);
  if (target.warnings?.length) {
    lines.push("", "Warnings:");
    for (const warning of target.warnings) lines.push(row(`${warning.post}: ${warning.field}: ${warning.warning}`));
  }
  if ("surface" in target) {
    lines.push("", "Surface:");
    if (target.surface === null) lines.push("  (none)");
    else for (const line of printedLines(target.surface ?? "")) lines.push(`    ${line}`);
  }
  if (target.children) {
    lines.push("", "Children:");
    if (target.page) lines.push(`  showing ${target.page.shown} of ${target.page.total} (${target.page.order})`);
    if (!target.children.length) lines.push("  (none)");
    for (const child of target.children) {
      if (child.kind === "section") {
        const duplicate = child.occurrence > 1 ? `, occurrence ${child.occurrence}` : "";
        lines.push(row(`${"#".repeat(child.level)} ${child.name} (line ${child.line}${duplicate})`));
      } else {
        const suffix = child.kind === "directory" ? "/" : "";
        const post = child.post ? ` [${renderPostHandle(child.post)}]` : "";
        // The name the author gave it, then its summary. A name that is only the file's or folder's own
        // name, or a post's id, is the position again and is left out.
        const own = basename(child.position);
        const named = child.name !== own && child.name !== basename(own, ".md") && child.name !== child.post?.id ? child.name : undefined;
        const label = [named, child.summary !== named ? child.summary : undefined].filter(Boolean).join(" — ");
        lines.push(row(`${child.position}${suffix}${post}${label ? ` — ${label}` : ""}`));
      }
    }
    if (target.omittedChildren) lines.push(`  … and ${target.omittedChildren} more`);
    if (target.page?.nextCursor) lines.push(row(`next cursor: ${target.page.nextCursor}`));
  }
  if (target.map?.block) {
    lines.push("", "Map:");
    if (!target.map.block.members.length) lines.push("  (none)");
    for (const member of target.map.block.members) lines.push(renderMapMember(member, target.map.block.roots));
  }
  return lines.join("\n");
}

function portablePosition(base: string, target: string): string {
  const value = relative(base, target).split(sep).join("/");
  return value || ".";
}

function isLookTarget(
  position: string,
  kind: "directory" | "markdown",
  hasRepoRoot: boolean,
): boolean {
  if (!hasRepoRoot || position === ".") return true;
  const classified = classifyRepositoryPath(position, kind === "directory" ? "directory" : "file");
  if (classified.status !== "ok") return false;
  if (classified.role === "reserved") return false;
  if (classified.role === "ordinary" || classified.role === "knowledge") return true;
  if (classified.role === "agent-context") return true;
  if (classified.role === "extension") {
    return classified.extension === "_threads";
  }
  return false;
}

function isThreadPostPosition(position: string): boolean {
  const segments = position.split("/");
  const threadsIdx = segments.indexOf("_threads");
  if (threadsIdx === -1) return false;
  if (segments.length >= threadsIdx + 3) {
    const fileName = segments[segments.length - 1];
    if (fileName.toLowerCase() === "readme.md") return false;
    if (segments.includes("_agent")) return false;
    return fileName.endsWith(".md");
  }
  return false;
}

function isThreadFolderPosition(position: string): boolean {
  const segments = position.split("/");
  const threadsIdx = segments.indexOf("_threads");
  if (threadsIdx === -1) return false;
  return segments.length === threadsIdx + 2 && !segments[threadsIdx + 1].startsWith(".");
}

function isAgentPosition(position: string): boolean {
  const segments = position.split("/");
  return segments.includes("_agent");
}

function joinPortable(parent: string, child: string): string {
  return parent === "." ? child : `${parent}/${child}`;
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function contentRevision(content: string): string {
  return `sha256:${createHash("sha256").update(content, "utf-8").digest("hex")}`;
}
