import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  THREADS_DIRECTORY,
  THREAD_KINDS,
  parseThreadPost,
  parseAddressees,
  parseWrittenBy,
  THREAD_ASSET_MAX_BYTES,
  THREAD_ASSETS_PER_POST,
  THREAD_ASSET_NAME_MAX_BYTES,
  THREAD_ASSET_MAX_EDGE,
  THREAD_ASSET_MAX_PIXELS,
  THREAD_ASSET_DESCRIPTOR_MAX_BYTES,
  THREAD_ASSETS_DESCRIPTOR_MAX_BYTES,
  THREAD_ASSET_TYPES,
  THREAD_ASSET_ID,
  threadAssetInline,
  isThreadAssetName,
  readServedThreadAssets,
  threadAssetPath,
  matchThreadAssetLink,
  cleanThreadAssetImage,
  cleanThreadAssetPng,
  THREAD_ASSET_PNG_KEPT_CHUNKS,
  THREAD_ASSET_ICC_NAME,
  THREAD_ASSET_JPEG_DROPPED_MARKERS,
  THREAD_ASSET_WEBP_KEPT_CHUNKS,
  THREAD_ASSET_GIF_KEPT_EXTENSIONS,
  threadPostWriter,
  asksTo,
  inspectThreadPosts,
  currentThreadMap,
  reconstructThreadTimeline,
  resolveThreadGitPath,
  isThreadPosition,
  parseThreadAttachment,
  parseThreadAgreementAttachment,
  resolveThreadParent,
  resolveThreadPostById,
  childThreadsOfPost,
  isPostReference,
  type ThreadAttachment,
  type ThreadPost,
  type ThreadKind,
  HOSTED_THREAD_ID,
} from "./threads.js";
import { parseMap, buildMap, type MapBuildInput } from "./maps.js";
import { validateSpace } from "./conformance.js";
import { parseFrontmatter } from "./frontmatter.js";

const manifest = JSON.parse(
  readFileSync(
    new URL("../conformance/threads/manifest.json", import.meta.url),
    "utf-8",
  ),
) as {
  format: string;
  thread_directory: string;
  required_coverage: string[];
  vectors: any[];
  attachment_vectors: string;
  post_selection_vectors: string;
  hosted_id_vectors: string;
};

const attachments = JSON.parse(readFileSync(
  new URL("../conformance/threads/attachments.json", import.meta.url), "utf-8",
));
const postSelection = JSON.parse(readFileSync(
  new URL("../conformance/threads/post-selection.json", import.meta.url), "utf-8",
));
const hostedIds = JSON.parse(readFileSync(
  new URL("../conformance/threads/hosted-ids.json", import.meta.url), "utf-8",
));
const currentMap = JSON.parse(readFileSync(
  new URL("../conformance/threads/current-map.json", import.meta.url), "utf-8",
));
const metalayer = JSON.parse(readFileSync(
  new URL("../conformance/threads/metalayer.json", import.meta.url), "utf-8",
));
const agreementSchemaVectors = JSON.parse(readFileSync(
  new URL("../conformance/threads/agreement-schema.json", import.meta.url), "utf-8",
));
const addressees = JSON.parse(readFileSync(
  new URL("../conformance/threads/addressees.json", import.meta.url), "utf-8",
));
const writtenByVectors = JSON.parse(readFileSync(
  new URL("../conformance/threads/written-by.json", import.meta.url), "utf-8",
));
const askVectors = JSON.parse(readFileSync(
  new URL("../conformance/threads/asks.json", import.meta.url), "utf-8",
));
const assetVectors = JSON.parse(readFileSync(
  new URL("../conformance/threads/assets.json", import.meta.url), "utf-8",
));
const parentVectors = JSON.parse(readFileSync(
  new URL("../conformance/threads/parent.json", import.meta.url), "utf-8",
));
const threadAgreementSchema = JSON.parse(readFileSync(
  new URL("../schema/thread-agreement.schema.json", import.meta.url), "utf-8",
));
const noteSchema = JSON.parse(readFileSync(
  new URL("../schema/frontmatter.schema.json", import.meta.url), "utf-8",
));

// Exercise the published JSON Schema's optional parent fields and disjoint oneOf patterns.
// The other Agreement fields are intentionally unconstrained by this schema.
const AGREEMENT_PARENT_FIELDS = ["parent", "attached_to"] as const;
function acceptsAttachment(schema: any, frontmatter: Record<string, unknown>): boolean {
  return AGREEMENT_PARENT_FIELDS.every((field) => {
    if (!(field in frontmatter)) return true;
    const value = frontmatter[field];
    const fieldSchema = schema.properties[field];
    const alternatives = fieldSchema.oneOf ?? [fieldSchema];
    return alternatives.filter((alternative: any) =>
      alternative.type === "string" && typeof value === "string" &&
      new RegExp(alternative.pattern).test(value) &&
      (!alternative.not || !new RegExp(alternative.not.pattern).test(value))
    ).length === 1;
  });
}

describe("Thread Agreement JSON Schema vectors", () => {
  it("publishes a separate optional schema and portable cases", () => {
    expect(manifest.agreement_schema_vectors).toBe("agreement-schema.json");
    expect(agreementSchemaVectors.format).toBe("ideaspaces-thread-agreement-schema/v1");
    expect(agreementSchemaVectors.schema).toBe("../../schema/thread-agreement.schema.json");
    expect(threadAgreementSchema.$schema).toBe("https://json-schema.org/draft/2020-12/schema");
    expect(threadAgreementSchema.type).toBe("object");
    expect(threadAgreementSchema.additionalProperties).toBe(true);
    expect(threadAgreementSchema.required).toBeUndefined();
    expect(threadAgreementSchema.properties.attached_to.oneOf).toHaveLength(2);
    expect(threadAgreementSchema.properties.parent.oneOf).toHaveLength(2);
    expect(noteSchema.properties.attached_to.pattern).toBe("^[a-z][a-z0-9_]*:.+$");
  });

  it.each(agreementSchemaVectors.cases)("checks $id", (vector: any) => {
    expect(acceptsAttachment(threadAgreementSchema, vector.frontmatter)).toBe(vector.valid);
    const field = AGREEMENT_PARENT_FIELDS.find((name) => name in vector.frontmatter);
    if (field) {
      const parsedAgreement = parseThreadAgreementAttachment(
        `---\n${field}: ${JSON.stringify(vector.frontmatter[field])}\n---\n`,
        "_threads/t/_agent/agreement.md",
      );
      expect(parsedAgreement.status).toBe(vector.parent ? "valid" : "absent");
      if (!vector.parent) {
        expect(parsedAgreement).toEqual({ status: "absent", warning: field === "parent" ? "invalid_parent" : "invalid_attached_to" });
      }
    }
  });

  it.each(agreementSchemaVectors.note_schema_boundary)("keeps Note subjects separate: $frontmatter.attached_to", (vector: any) => {
    const value = vector.frontmatter.attached_to;
    expect(new RegExp(noteSchema.properties.attached_to.pattern).test(value)).toBe(vector.valid);
  });
});

describe("portable Thread attachments", () => {
  it("publishes language-neutral attachment vectors", () => {
    expect(manifest.attachment_vectors).toBe("attachments.json");
    expect(attachments.format).toBe("ideaspaces-thread-attachments/v1");
    expect(attachments.vectors.length).toBeGreaterThan(0);
    const covered = new Set([...manifest.vectors, ...attachments.vectors, ...metalayer.vectors, ...postSelection.vectors, ...currentMap.vectors, ...parentVectors.vectors, ...addressees.vectors, ...writtenByVectors.vectors, ...askVectors.vectors, ...assetVectors.vectors].flatMap((vector: any) => vector.covers));
    for (const requirement of manifest.required_coverage) expect(covered.has(requirement), requirement).toBe(true);
  });

  it.each(attachments.opening_alias_cases)("opening link $attached_to", (vector: any) => {
    const attachment = parseThreadAttachment(vector.attached_to);
    expect(attachment).toEqual({ kind: vector.kind, value: vector.value, raw: vector.attached_to });
    if (!attachment) return;
    const resolved = resolveThreadParent(attachment, [{
      root: "home", pin: "aaaa", posts: [{ path: "_threads/parent/first.md", id: "msg_parent" }],
    }]);
    expect(resolved.status).toBe(vector.resolution);
  });

  it.each(attachments.negative_cases)("rejects $id", (vector: any) => {
    expect(parseThreadAgreementAttachment(vector.agreement, vector.agreementPath)).toEqual(vector.expected);
  });

  it.each(attachments.vectors)("executes $id", (vector: any) => {
    const parsed = parseThreadAgreementAttachment(vector.agreement, vector.agreementPath);
    expect(parsed.status).toBe(vector.expected.status === "invalid" ? "invalid" : "valid");
    if (parsed.status === "invalid") {
      expect(parsed.issue).toBe(vector.expected.issue);
      if (vector.expected.subject) {
        expect(parseFrontmatter(vector.agreement)?.attached_to).toBe(vector.expected.subject);
      }
      return;
    }
    if (parsed.status !== "valid") throw new Error("Expected a parent attachment");
    expect(parsed.attachment.kind).toBe(vector.expected.kind);
    const resolved = resolveThreadParent(parsed.attachment, vector.roots, vector.authoredPin);
    expect(resolved.status).toBe(vector.expected.status);
    if (resolved.status === "resolved") {
      expect(resolved.parent).toEqual(vector.expected.parent);
      const children = (vector.children ?? []).map((child: any) => ({
        threadPath: child.threadPath,
        attachment: parseThreadAttachment(child.attachment),
      }));
      expect(childThreadsOfPost(resolved.parent, children, vector.roots)).toEqual(vector.expected.children);
    } else {
      expect("parent" in resolved).toBe(false);
      if (vector.children) {
        const children = vector.children.map((child: any) => ({
          threadPath: child.threadPath,
          attachment: parseThreadAttachment(child.attachment),
        }));
        for (const child of children) {
          expect(resolveThreadParent(child.attachment, vector.roots, vector.authoredPin).status).not.toBe("resolved");
        }
        const candidate = vector.roots[0]?.posts[0];
        if (candidate) {
          expect(childThreadsOfPost({ root: vector.roots[0].root, pin: vector.roots[0].pin, ...candidate }, children, vector.roots))
            .toEqual(vector.expected.children);
        }
      }
    }
  });

  it("does not interpret a Note's typed subject as a Thread parent", () => {
    expect(parseThreadAgreementAttachment("---\nattached_to: node:thing\n---\n", "_threads/child/_agent/agreement.md"))
      .toEqual({ status: "absent", warning: "invalid_attached_to" });
    expect(parseFrontmatter("---\nattached_to: node:thing\n---\n")?.attached_to).toBe("node:thing");
    for (const value of ["_threads/../parent/post.md", "_threads/x/README.md", "_threads/.hidden/post.md", "msg_", "_threads/x/./post.md"]) {
      expect(parseThreadAttachment(value)).toBeNull();
    }
    expect(parseThreadAgreementAttachment("---\nname: Child\n---\n", "_threads/child/_agent/agreement.md"))
      .toEqual({ status: "absent" });
    expect(parseThreadAgreementAttachment("# Plain Markdown", "_threads/child/_agent/agreement.md"))
      .toEqual({ status: "absent" });
    for (const value of ["[one, two]", "''", "msg_"]) {
      expect(parseThreadAgreementAttachment(`---\nattached_to: ${value}\n---\n`, "_threads/child/_agent/agreement.md"))
        .toEqual({ status: "absent", warning: "invalid_attached_to" });
    }
  });

  it("does not choose duplicate paths or ids, or reverse-link an unresolved child", () => {
    const first = { root: "first", pin: "a", posts: [{ path: "_threads/a/one.md", id: "msg_same" }] };
    const second = { root: "second", pin: "b", posts: [{ path: "_threads/a/one.md", id: "msg_same" }] };
    expect(resolveThreadParent({ kind: "path", value: "_threads/a/one.md" }, [first, second]))
      .toEqual({ status: "ambiguous" });
    expect(resolveThreadParent({ kind: "id", value: "msg_same" }, [{ ...first, posts: [...first.posts, { path: "_threads/a/two.md", id: "msg_same" }] }]))
      .toEqual({ status: "ambiguous" });
    const parent = resolveThreadParent({ kind: "id", value: "msg_same" }, [first]);
    if (parent.status !== "resolved") throw new Error("Expected resolved parent");
    expect(childThreadsOfPost(parent.parent, [
      { threadPath: "_threads/valid", attachment: { kind: "id", value: "msg_same" }, authoredPin: "a" },
      { threadPath: "_threads/wrong-pin", attachment: { kind: "id", value: "msg_same" }, authoredPin: "b" },
      { threadPath: "_threads/missing", attachment: { kind: "id", value: "msg_missing" } },
    ], [first])).toEqual(["_threads/valid"]);
  });
});

describe("metalayer conformance vectors", () => {
  it("publishes independent field, mark, parent, and unreadable cases", () => {
    expect(metalayer.format).toBe("ideaspaces-thread-metalayer/v1");
    expect(metalayer.vectors.length).toBeGreaterThanOrEqual(7);
  });

  const rawLink = (value: ThreadAttachment | "unknown" | null | undefined) =>
    value === "unknown" || value === null || value === undefined ? value ?? null : value.raw;

  function executeThreadVector(vector: any): void {
    if (vector.operation === "parse_post") {
      const parsed = parseThreadPost(vector.input.content, vector.input.path);
      expect(parsed.status).toBe(vector.expected.status);
      if (parsed.status !== "valid") throw new Error("Expected readable post");
      expect(parsed.post.id).toBe(vector.expected.id);
      expect(parsed.post.warnings).toEqual(vector.expected.warnings);
      if ("parent" in vector.expected) expect(rawLink(parsed.post.parent)).toBe(vector.expected.parent);
      if ("about" in vector.expected) expect(parsed.post.about?.map((link) => link.raw) ?? null).toEqual(vector.expected.about);
      if ("attachedTo" in vector.expected) expect(rawLink(parsed.post.attachedTo)).toBe(vector.expected.attachedTo);
      if (vector.expected.references) expect(parsed.post.references).toEqual(vector.expected.references);
      if (vector.expected.mapDropped) expect(parsed.post.mapResult).toBeUndefined();
      if (vector.expected.mapMemberPositions) {
        expect(parsed.post.mapResult?.status).toBe("valid");
        if (parsed.post.mapResult?.status === "valid") {
          expect(parsed.post.mapResult.map.members.filter((m) => "position" in m).map((m) => m.position))
            .toEqual(vector.expected.mapMemberPositions);
        }
      }
    } else if (vector.operation === "reconstruct_timeline") {
      const posts = vector.input.posts.map(({ content, path }: any) => {
        const parsed = parseThreadPost(content, path);
        if (parsed.status !== "valid") throw new Error(`Invalid fixture ${path}`);
        return parsed.post;
      });
      const timeline = reconstructThreadTimeline(posts);
      expect(timeline.posts.map((p) => p.id)).toEqual(vector.expected.linearized_ids);
      expect(timeline.childrenByParentId.get(vector.expected.childOf)?.map((p) => p.id)).toEqual(vector.expected.childIds);
      if (vector.expected.kind) expect(timeline.postsById.get(vector.expected.kindPost)?.kind).toBe(vector.expected.kind);
      if (vector.expected.warningPost) {
        expect(timeline.postsById.get(vector.expected.warningPost)?.warnings).toContainEqual(vector.expected.warning);
      }
      if (vector.expected.markValues) {
        expect(timeline.postsById.get(vector.expected.markTarget)?.marks?.map((m) => m.mark)).toEqual(vector.expected.markValues);
        expect(timeline.postsById.get(vector.expected.markTarget)?.marks?.map((m) => m.id)).toEqual(vector.expected.markIds);
      }
    } else if (vector.operation === "resolve_parent") {
      const attachment = parseThreadAttachment(vector.input.parent ?? vector.input.attached_to);
      expect(attachment).not.toBeNull();
      if (!attachment) throw new Error("Expected typed attachment");
      const resolved = resolveThreadParent(attachment, vector.input.roots);
      if (vector.expected.attachmentKind) expect(attachment.kind).toBe(vector.expected.attachmentKind);
      if (vector.expected.status === "resolved") {
        expect(resolved).toEqual({ status: "resolved", parent: vector.expected.parent });
      } else if (vector.expected.status === "none") {
        expect(resolved).toEqual({ status: "none", attachment });
      } else {
        expect(resolved).toEqual({ status: vector.expected.status });
      }
    } else if (vector.operation === "inspect_posts") {
      const agreement = vector.input.agreement
        ? parseThreadAgreementAttachment(vector.input.agreement, "_threads/child/_agent/agreement.md") : undefined;
      const inspection = inspectThreadPosts(vector.input.sources, agreement);
      const raw = (value: typeof inspection.parent) =>
        value === "unknown" || value === null ? value : value.raw;
      expect(raw(inspection.parent)).toBe(vector.expected.parent);
      if (vector.expected.origin !== undefined) expect(raw(inspection.origin)).toBe(vector.expected.origin);
      expect(inspection.closed).toBe(vector.expected.closed);
      expect(inspection.writable).toBe(vector.expected.writable);
      expect(inspection.writeRefusal).toBe(vector.expected.writeRefusal);
      if ("source" in vector.expected) expect(inspection.source).toBe(vector.expected.source);
      if ("parentPost" in vector.expected) expect(inspection.parentPost ?? null).toEqual(vector.expected.parentPost);
      if ("about" in vector.expected) expect(inspection.about.map((link) => link.raw)).toEqual(vector.expected.about);
      if ("aboutPost" in vector.expected) expect(inspection.aboutPost ?? null).toEqual(vector.expected.aboutPost);
      if (vector.expected.readableIds) expect(inspection.posts.map((p) => p.id)).toEqual(vector.expected.readableIds);
      if (vector.expected.unreadablePaths) {
        expect(inspection.unreadable.map((p) => p.path)).toEqual(vector.expected.unreadablePaths);
        for (const path of vector.expected.unreadablePaths) {
          expect(inspection.warnings.some((w) => w.post === path)).toBe(true);
        }
      }
      if (vector.expected.warnings) expect(inspection.warnings).toEqual(vector.expected.warnings);
    } else throw new Error(`Unknown operation ${vector.operation}`);
  }

  it.each(metalayer.vectors)("executes $id", (vector: any) => executeThreadVector(vector));

  it("publishes parent and about vectors through the manifest", () => {
    expect((manifest as any).parent_vectors).toBe("parent.json");
    expect(parentVectors.format).toBe("ideaspaces-thread-parent/v1");
    expect(parentVectors.vectors.length).toBeGreaterThanOrEqual(20);
  });

  it.each(parentVectors.vectors)("executes $id", (vector: any) => executeThreadVector(vector));

  it("names the kinds that make a tree edge", () => {
    for (const value of ["post:msg_a", "msg_a", "_threads/t/01.md", "post:@n_0123456789abcdef01234567//_threads/t/msg_a"]) {
      const link = parseThreadAttachment(value);
      expect(link, value).not.toBeNull();
      expect(isPostReference(link!), value).toBe(true);
    }
    for (const value of ["note:@home//notes/a.md", "id:msg_a", "path:_threads/t/01.md", "repo:n_0123456789abcdef01234567"]) {
      const link = parseThreadAttachment(value);
      expect(link, value).not.toBeNull();
      expect(isPostReference(link!), value).toBe(false);
    }
  });
});

describe("the current Thread Map", () => {
  it("publishes independently executable vectors", () => {
    expect((manifest as any).current_map_vectors).toBe("current-map.json");
    expect(currentMap.format).toBe("ideaspaces-thread-current-map/v1");
    expect(currentMap.operation).toBe("current_thread_map");
  });

  it.each(currentMap.vectors)("reads $id", (vector: any) => {
    const result = currentThreadMap(vector.posts, vector.options);
    const expected = vector.expected;
    expect(result.status).toBe(expected.status);
    expect(result.post).toEqual(expected.post);
    expect(result.reason).toBe(expected.reason);
    expect(result.skipped).toEqual(expected.skipped);
    expect(result.warnings).toEqual(expected.warnings);
    expect(result.lookback).toEqual(expected.lookback);
    if (expected.members === undefined) expect(result.map).toBeUndefined();
    else expect(result.map?.members.map((member: any) => member.position)).toEqual(expected.members);
  });

  it("refuses a lookback that is not a positive integer", () => {
    for (const lookback of [0, -1, 1.5, Number.NaN]) {
      expect(() => currentThreadMap([], { lookback })).toThrow(RangeError);
    }
  });

  it("does not depend on the order posts are supplied in", () => {
    const vector = currentMap.vectors.find((entry: any) => entry.id === "snapshot-replaces-opening");
    const forward = currentThreadMap(vector.posts);
    const backward = currentThreadMap([...vector.posts].reverse());
    expect(backward).toEqual(forward);
  });
});

describe("bounded post-id selection", () => {
  it("publishes independently executable selection vectors", () => {
    expect(manifest.post_selection_vectors).toBe("post-selection.json");
    expect(postSelection.format).toBe("ideaspaces-thread-post-selection/v1");
  });
  it.each(postSelection.vectors)("selects $id", (vector: any) => {
    expect(resolveThreadPostById(vector.query, vector.posts)).toEqual(vector.expected);
  });
  const posts = [
    { path: "_threads/engine/01.md", id: "msg_75cc2f37-e925-48e0-a801-c0ac7920c8be" },
    { path: "_threads/other/02.md", id: "msg_other" },
  ];
  it("selects a unique full id or eight-hex shorthand from supplied posts only", () => {
    expect(resolveThreadPostById(posts[0].id, posts)).toEqual({ status: "resolved", post: posts[0] });
    expect(resolveThreadPostById("msg_75cc2f37", posts)).toEqual({ status: "resolved", post: posts[0] });
    expect(resolveThreadPostById("msg_75cc2f38", posts)).toEqual({ status: "unresolved" });
  });
  it("never guesses a duplicate id or shared shorthand and ignores non-post paths", () => {
    expect(resolveThreadPostById("msg_other", [...posts, { path: "_threads/copied/03.md", id: "msg_other" }])).toEqual({ status: "ambiguous" });
    expect(resolveThreadPostById("msg_75cc2f37", [...posts,
      { path: "_threads/another/04.md", id: "msg_75cc2f37-aaaaaaaa-bbbb-cccc-dddddddddddd" }])).toEqual({ status: "ambiguous" });
    expect(resolveThreadPostById("msg_other", [{ path: "notes/other.md", id: "msg_other" }])).toEqual({ status: "unresolved" });
  });
});

describe("hosted Thread ids", () => {
  it("checks the prefix and characters, never a length", () => {
    expect(hostedIds.format).toBe("ideaspaces-hosted-thread-ids/v1");
    expect(manifest.hosted_id_vectors).toBe("hosted-ids.json");
    for (const vector of hostedIds.vectors) {
      expect(HOSTED_THREAD_ID.test(vector.id), vector.why).toBe(vector.valid);
    }
    expect(hostedIds.vectors.some((vector: { valid: boolean }) => !vector.valid)).toBe(true);
  });

  it("carries no state between checks", () => {
    expect(HOSTED_THREAD_ID.global || HOSTED_THREAD_ID.sticky).toBe(false);
  });
});

describe("threads primitives", () => {
  it("exports expected constants and kind definitions", () => {
    expect(THREADS_DIRECTORY).toBe("_threads");
    expect(THREAD_KINDS).toEqual(["post", "snapshot", "reframe", "correction", "closure", "mark", "removal"]);
  });

  it("identifies thread positions", () => {
    expect(isThreadPosition("_threads")).toBe(true);
    expect(isThreadPosition("_threads/2026-09-26-auth/README.md")).toBe(true);
    expect(isThreadPosition("subspace/_threads/2026-09-26-auth/post.md")).toBe(true);
    expect(isThreadPosition("notes/decision.md")).toBe(false);
    expect(isThreadPosition("_agent/agreement.md")).toBe(false);
  });

  it("parses frontmatter of vector posts with parseFrontmatter directly", () => {
    const postContent = `---
id: test-01
kind: post
name: "Title: with colon"
summary: "Summary: with colon"
---
Body content`;
    const fm = parseFrontmatter(postContent);
    expect(fm).toEqual({
      id: "test-01",
      kind: "post",
      name: "Title: with colon",
      summary: "Summary: with colon",
    });
  });

  it("rejects post with missing or empty id", () => {
    expect(parseThreadPost("---\nkind: post\n---\nbody")).toEqual({
      status: "invalid",
      issues: ["invalid_id"],
    });
    expect(parseThreadPost("---\nid: '  '\n---\nbody")).toEqual({
      status: "invalid",
      issues: ["invalid_id"],
    });
  });

  it("accepts post with unknown kind and keeps raw kind", () => {
    expect(parseThreadPost("---\nid: p1\nkind: unknown_kind\n---\nbody")).toEqual({
      status: "valid",
      post: {
        id: "p1",
        path: "",
        kind: "unknown_kind",
        frontmatter: {
          id: "p1",
          kind: "unknown_kind",
        },
        body: "body",
        inReplyTo: [],
        references: [],
      },
    });
  });

  it("tolerates bad map block, drops map and records field warning", () => {
    const content = `---
id: p1
map:
  members:
    - root: 0
      position: _agent/foundation.md
---
body`;
    const result = parseThreadPost(content);
    expect(result.status).toBe("valid");
    if (result.status === "valid") {
      expect(result.post.mapResult).toMatchObject({ status: "valid", map: { members: [] } });
      expect(result.post.warnings).toEqual([
        { field: "map.members[0].root", warning: "invalid_root_index" },
      ]);
    }
  });

  it("tolerates invalid references, in_reply_to, and supersedes with field warnings", () => {
    const content = `---
id: p1
in_reply_to: 1234
references: "not-an-array"
supersedes: ""
---
body`;
    const result = parseThreadPost(content);
    expect(result.status).toBe("valid");
    if (result.status === "valid") {
      expect(result.post.inReplyTo).toEqual([]);
      expect(result.post.references).toEqual([]);
      expect(result.post.supersedes).toBeUndefined();
      expect(result.post.warnings).toEqual([
        { field: "in_reply_to", warning: "invalid_in_reply_to" },
        { field: "references", warning: "invalid_references" },
        { field: "supersedes", warning: "invalid_supersedes" },
      ]);
    }
  });

  it("parses kind: mark and folds marks onto target post in timeline reconstruction", () => {
    const targetPostContent = `---
id: msg_target
author: Alice
date: 2026-10-21T07:00:00.000Z
---
Target task post.`;
    const mark1Content = `---
id: msg_m1
kind: mark
mark: claimed
author: Integrator
in_reply_to: msg_target
date: 2026-10-21T07:10:00.000Z
---
Claimed.`;
    const mark2Content = `---
id: msg_m2
kind: mark
mark: claimed
author: Integrator
in_reply_to: msg_target
date: 2026-10-21T07:15:00.000Z
---
Claimed again.`;
    const mark3Content = `---
id: msg_m3
kind: mark
mark: done
author: Integrator
in_reply_to: msg_target
date: 2026-10-21T07:20:00.000Z
---
Done.`;
    const correctionContent = `---
id: msg_m4
kind: correction
supersedes: msg_m1
in_reply_to: msg_target
date: 2026-10-21T07:25:00.000Z
---
Superseded old claim.`;

    const parsedTarget = parseThreadPost(targetPostContent, "_threads/t/01.md");
    const parsedM1 = parseThreadPost(mark1Content, "_threads/t/02.md");
    const parsedM2 = parseThreadPost(mark2Content, "_threads/t/03.md");
    const parsedM3 = parseThreadPost(mark3Content, "_threads/t/04.md");
    const parsedM4 = parseThreadPost(correctionContent, "_threads/t/05.md");

    expect(parsedTarget.status).toBe("valid");
    expect(parsedM1.status).toBe("valid");
    expect(parsedM2.status).toBe("valid");
    expect(parsedM3.status).toBe("valid");
    expect(parsedM4.status).toBe("valid");

    if (
      parsedTarget.status === "valid" &&
      parsedM1.status === "valid" &&
      parsedM2.status === "valid" &&
      parsedM3.status === "valid" &&
      parsedM4.status === "valid"
    ) {
      expect(parsedM1.post.kind).toBe("mark");
      expect(parsedM1.post.mark).toBe("claimed");

      const timeline = reconstructThreadTimeline([
        parsedTarget.post,
        parsedM1.post,
        parsedM2.post,
        parsedM3.post,
        parsedM4.post,
      ]);

      // Timeline only contains non-mark posts
      expect(timeline.posts.map((p) => p.id)).toEqual(["msg_target", "msg_m4"]);

      // Target post has marks folded: msg_m1 was superseded by msg_m4, msg_m2 is deduplicated, msg_m3 is done
      const targetInTimeline = timeline.postsById.get("msg_target");
      expect(targetInTimeline?.marks).toEqual([
        {
          author: "Integrator",
          mark: "claimed",
          id: "msg_m2",
          date: "2026-10-21T07:15:00.000Z",
        },
        {
          author: "Integrator",
          mark: "done",
          id: "msg_m3",
          date: "2026-10-21T07:20:00.000Z",
        },
      ]);
    }
  });

  it("reconstructs without mutating input or keeping marks from an earlier result", () => {
    const post = (id: string, fields = "") => {
      const result = parseThreadPost(`---\nid: ${id}\n${fields}---\nBody`, `_threads/a/${id}.md`);
      if (result.status !== "valid") throw new Error(`Fixture ${id} is unreadable`);
      return result.post;
    };
    const opening = post("msg_open");
    const mark = post("msg_mark", "kind: mark\nmark: claimed\nauthor: Agent\nin_reply_to: msg_open\n");
    const correction = post("msg_fix", "kind: correction\nsupersedes: msg_mark\nin_reply_to: msg_open\n");
    const before = reconstructThreadTimeline([opening, mark]);
    expect(before.postsById.get("msg_open")?.marks?.map((m) => m.id)).toEqual(["msg_mark"]);
    expect(opening.marks).toBeUndefined();
    expect(mark.marks).toBeUndefined();
    const after = reconstructThreadTimeline([opening, mark, correction]);
    expect(after.postsById.get("msg_open")?.marks).toBeUndefined();
    expect(before.postsById.get("msg_open")?.marks?.map((m) => m.id)).toEqual(["msg_mark"]);
    expect(reconstructThreadTimeline([opening]).postsById.get("msg_open")?.marks).toBeUndefined();
  });

  it("keeps malformed and orphaned marks visible, and does not merge anonymous authors", () => {
    const post = (id: string, fields = "") => {
      const result = parseThreadPost(`---\nid: ${id}\n${fields}---\nBody`, `_threads/a/${id}.md`);
      if (result.status !== "valid") throw new Error(`Fixture ${id} is unreadable`);
      return result.post;
    };
    const opening = post("msg_open");
    const missingValue = post("msg_missing_mark", "kind: mark\nin_reply_to: msg_open\n");
    const multiTarget = post("msg_multi", "kind: mark\nmark: claimed\nin_reply_to: [msg_open, msg_other]\n");
    const orphan = post("msg_orphan", "kind: mark\nmark: claimed\nin_reply_to: msg_other\n");
    const anonymousA = post("msg_anon_a", "kind: mark\nmark: claimed\nin_reply_to: msg_open\n");
    const anonymousB = post("msg_anon_b", "kind: mark\nmark: claimed\nin_reply_to: msg_open\n");
    const onMark = post("msg_on_mark", "kind: mark\nmark: done\nin_reply_to: msg_anon_a\n");
    const timeline = reconstructThreadTimeline([opening, missingValue, multiTarget, orphan, anonymousA, anonymousB, onMark]);
    expect(timeline.posts.map((p) => p.id)).toEqual(["msg_on_mark", "msg_open", "msg_missing_mark", "msg_multi", "msg_orphan"]);
    expect(timeline.postsById.get("msg_missing_mark")?.warnings).toContainEqual({ field: "mark", warning: "missing_mark" });
    expect(timeline.postsById.get("msg_multi")?.warnings).toContainEqual({ field: "in_reply_to", warning: "mark_requires_one_target" });
    expect(timeline.postsById.get("msg_orphan")?.warnings).toContainEqual({ field: "in_reply_to", warning: "mark_target_missing" });
    expect(timeline.postsById.get("msg_on_mark")?.warnings).toContainEqual({ field: "in_reply_to", warning: "mark_target_missing" });
    expect(timeline.postsById.get("msg_open")?.marks?.map((m) => m.id)).toEqual(["msg_anon_a", "msg_anon_b"]);
  });

  it("identifies the same opening from filename order as the DAG's conforming root", () => {
    const open = { path: "_threads/a/01.md", content: "---\nid: msg_open\n---\nStart" };
    const reply = { path: "_threads/a/02.md", content: "---\nid: msg_reply\nin_reply_to: msg_open\n---\nReply" };
    const inspected = inspectThreadPosts([reply, open]);
    expect(inspected.posts[0]?.id).toBe("msg_open");
    expect(inspected.writable).toBe(true);
    expect(reconstructThreadTimeline(inspected.posts).roots.map((node) => node.post.id)).toEqual(["msg_open"]);
  });

  it("parses typed attached_to on opening post and resolves only post: as tree edges", () => {
    const postNote = parseThreadPost(`---
id: msg_open1
attached_to: note:@notes//docs/api.md
---
Opening post`);
    const postRepo = parseThreadPost(`---
id: msg_open2
attached_to: repo:n_0123456789abcdef01234567
---
Opening post`);
    const postParent = parseThreadPost(`---
id: msg_open3
attached_to: post:msg_parent
---
Opening post`);

    expect(postNote.status).toBe("valid");
    expect(postRepo.status).toBe("valid");
    expect(postParent.status).toBe("valid");

    if (postNote.status === "valid" && postRepo.status === "valid" && postParent.status === "valid") {
      expect(postNote.post.attachedTo).toEqual({
        kind: "note",
        value: "@notes//docs/api.md",
        raw: "note:@notes//docs/api.md",
      });
      expect(postRepo.post.attachedTo).toEqual({
        kind: "repo",
        value: "n_0123456789abcdef01234567",
        raw: "repo:n_0123456789abcdef01234567",
      });
      expect(postParent.post.attachedTo).toEqual({
        kind: "post",
        value: "msg_parent",
        raw: "post:msg_parent",
      });

      const root = {
        root: "space",
        pin: "p1",
        posts: [{ path: "_threads/t1/01.md", id: "msg_parent" }],
      };

      // Only post: resolves as a parent edge
      expect(resolveThreadParent(postParent.post.attachedTo!, [root])).toEqual({
        status: "resolved",
        parent: { root: "space", pin: "p1", path: "_threads/t1/01.md", id: "msg_parent" },
      });
      expect(resolveThreadParent(postNote.post.attachedTo!, [root])).toEqual({
        status: "none", attachment: postNote.post.attachedTo,
      });
      expect(resolveThreadParent(postRepo.post.attachedTo!, [root])).toEqual({
        status: "none", attachment: postRepo.post.attachedTo,
      });
    }
  });
});

describe("threads conformance manifest", () => {
  const tempDirs: string[] = [];

  afterEach(async () => {
    await Promise.all(
      tempDirs.map((dir) => rm(dir, { recursive: true, force: true })),
    );
    tempDirs.length = 0;
  });

  it("has the expected language-neutral format and complete declared coverage", () => {
    expect(manifest.format).toBe("ideaspaces-threads/v1");
    expect(manifest.thread_directory).toBe("_threads");
    const covered = new Set([...manifest.vectors, ...attachments.vectors, ...metalayer.vectors, ...postSelection.vectors, ...currentMap.vectors, ...parentVectors.vectors, ...addressees.vectors, ...writtenByVectors.vectors, ...askVectors.vectors, ...assetVectors.vectors].flatMap((vector: any) => vector.covers));
    for (const requirement of manifest.required_coverage) {
      expect(covered.has(requirement), requirement).toBe(true);
    }
  });

  it.each(manifest.vectors)("executes $id", async (vector) => {
    switch (vector.operation) {
      case "parse_post": {
        const result = parseThreadPost(vector.input.content, vector.input.path);
        expect(result.status).toBe(vector.expected.status);
        if (result.status === "valid") {
          expect(result.post.id).toBe(vector.expected.post.id);
          expect(result.post.kind).toBe(vector.expected.post.kind);
          expect(result.post.inReplyTo).toEqual(vector.expected.post.inReplyTo);
          expect(result.post.references).toEqual(vector.expected.post.references);
          if ("date" in vector.expected.post) expect(result.post.date ?? null).toBe(vector.expected.post.date);
          if ("fileDate" in vector.expected.post) expect(result.post.fileDate ?? null).toBe(vector.expected.post.fileDate);
          if ("dateWarning" in vector.expected.post) expect(result.post.dateWarning ?? null).toBe(vector.expected.post.dateWarning);
          if (vector.expected.post.body) {
            expect(result.post.body).toBe(vector.expected.post.body);
          }
          // parseFrontmatter must accept the raw content without returning null
          expect(parseFrontmatter(vector.input.content)).not.toBeNull();
        } else if (vector.expected.issues) {
          expect(result.issues).toEqual(vector.expected.issues);
        }
        break;
      }
      case "reconstruct_timeline": {
        const parsedPosts: ThreadPost[] = vector.input.posts.map((raw: any) => {
          const parsed = parseThreadPost(raw.content, raw.path);
          if (parsed.status !== "valid") {
            throw new Error(`Failed to parse post ${raw.id}: ${parsed.issues.join(", ")}`);
          }
          return parsed.post;
        });
        const timeline = reconstructThreadTimeline(parsedPosts);
        const actualIds = timeline.posts.map((p) => p.id);
        expect(actualIds).toEqual(vector.expected.linearized_ids);
        break;
      }
      case "map_member_resolution": {
        const mapResult = buildMap(vector.input.map as MapBuildInput);
        expect(mapResult.status).toBe(vector.expected.valid_map ? "valid" : "invalid");
        if (mapResult.status === "valid") {
          for (const item of vector.expected.resolved_positions) {
            const member = mapResult.map.members[item.member_index];
            if ("position" in member) {
              const treeFiles: string[] = vector.input.trees[String(item.root)] ?? [];
              const treeSet = new Set(treeFiles);
              const resolved = resolveThreadGitPath(member.position, (p) => treeSet.has(p));
              expect(resolved).toBe(item.resolved_tree_path);
            } else {
              throw new Error(`Expected position member at index ${item.member_index}`);
            }
          }
        }
        break;
      }
      case "map_member_refusals": {
        for (const testCase of vector.cases) {
          const result = parseMap({
            roots: [
              {
                repo: "https://ideaspaces.example/repos/n_0123456789abcdef01234567",
                sha: "1111111111111111111111111111111111111111",
              },
            ],
            members: [
              {
                root: 0,
                position: testCase.position,
                depth: "summary",
              },
            ],
          });
          expect(result.status).toBe("invalid");
          if (result.status === "invalid") {
            expect(result.issues[0]?.code).toBe(testCase.expected_code);
          }
        }
        break;
      }
      case "validate_space": {
        const root = await mkdtemp(join(tmpdir(), "ideaspaces-threads-space-"));
        tempDirs.push(root);
        for (const [relPath, content] of Object.entries(vector.tree)) {
          const absPath = join(root, relPath);
          await mkdir(dirname(absPath), { recursive: true });
          await writeFile(absPath, content as string, "utf-8");
        }
        const report = await validateSpace(root);
        expect(report.ok).toBe(vector.expected.ok);
        expect(report.notesChecked).toBe(vector.expected.notes_checked);
        const unknownWarnings = report.issues
          .filter((i) => i.rule === "unknown-infrastructure")
          .map((i) => i.path);
        expect(unknownWarnings).toEqual(vector.expected.unknown_infrastructure_warnings);
        break;
      }
      default:
        throw new Error(`Unknown vector operation: ${(vector as any).operation}`);
    }
  });
});

describe("who a post asks", () => {
  it("publishes independently executable vectors", () => {
    expect((manifest as any).addressee_vectors).toBe("addressees.json");
    expect(addressees.format).toBe("ideaspaces-thread-addressees/v1");
  });

  it.each(addressees.vectors)("parses $id", (vector: any) => {
    const parsed = parseThreadPost(vector.input.content, vector.input.path);
    expect(parsed.status).toBe(vector.expected.status);
    if (parsed.status !== "valid") return;
    expect(parsed.post.to).toEqual(vector.expected.to);
    expect(parsed.post.warnings ?? []).toEqual(vector.expected.warnings);
    if (vector.expected.kind) expect(parsed.post.kind).toBe(vector.expected.kind);
  });

  it("reads a value the same way outside a post", () => {
    expect(parseAddressees(["Scout", " Scout "])).toEqual(["Scout"]);
    expect(parseAddressees([])).toEqual([]);
    expect(parseAddressees({ name: "Scout" })).toBeNull();
  });
});

describe("written_by: the firefly that wrote a post", () => {
  it("is pointed at from the manifest", () => {
    expect((manifest as any).written_by_vectors).toBe("written-by.json");
    expect(writtenByVectors.format).toBe("ideaspaces-thread-written-by/v1");
  });

  const of = (operation: string) => writtenByVectors.vectors.filter((vector: any) => vector.operation === operation);
  const readable = (vector: any) => vector.input.posts.map(({ content, path }: any) => {
    const parsed = parseThreadPost(content, path);
    if (parsed.status !== "valid") throw new Error(`Invalid fixture ${path}`);
    return parsed.post;
  });

  it("names an operation on every vector, and no other", () => {
    expect(new Set(writtenByVectors.vectors.map((vector: any) => vector.operation)))
      .toEqual(new Set(["parse_post", "post_writers", "reconstruct_timeline"]));
  });

  it.each(of("parse_post"))("parses $id", (vector: any) => {
    const parsed = parseThreadPost(vector.input.content, vector.input.path);
    expect(parsed.status).toBe(vector.expected.status);
    if (parsed.status !== "valid") return;
    expect(parsed.post.writtenBy ?? null).toEqual(vector.expected.written_by);
    expect(parsed.post.warnings ?? []).toEqual(vector.expected.warnings);
  });

  it.each(of("post_writers"))("says who wrote each post: $id", (vector: any) => {
    const writers = Object.fromEntries(readable(vector).map((post: any) => [post.id, threadPostWriter(post) ?? null]));
    expect(writers).toEqual(vector.expected.writers);
  });

  it.each(of("reconstruct_timeline"))("folds marks by who wrote them: $id", (vector: any) => {
    const timeline = reconstructThreadTimeline(readable(vector));
    const marks = (timeline.postsById.get(vector.expected.target)?.marks ?? []).map((mark) => ({
      id: mark.id,
      mark: mark.mark,
      author: mark.author,
      writer: mark.writtenBy?.agent ?? (mark.author || null),
    }));
    expect(marks).toEqual(vector.expected.marks);
  });

  it("is the two cases the rule was agreed for", () => {
    const ids = writtenByVectors.vectors.map((vector: any) => vector.id);
    expect(ids).toContain("two-fireflies-under-one-person-keep-separate-marks");
    expect(ids).toContain("a-fireflys-reply-is-the-fireflys-not-its-persons");
    const reply = writtenByVectors.vectors.find((vector: any) => vector.id === "a-fireflys-reply-is-the-fireflys-not-its-persons");
    const [, firefly, person] = readable(reply);
    expect(firefly.frontmatter.author).toBe(person.frontmatter.author);
    expect(threadPostWriter(firefly)).not.toBe(threadPostWriter(person));
  });

  it("keeps the firefly on a folded mark beside its author, and mutates no caller's post", () => {
    const vector = writtenByVectors.vectors.find((v: any) => v.id === "two-fireflies-under-one-person-keep-separate-marks");
    const posts = readable(vector);
    const marks = reconstructThreadTimeline(posts).postsById.get("msg_open")?.marks ?? [];
    expect(marks.map((mark) => mark.writtenBy?.name)).toEqual(["Pilot", "Scribe"]);
    expect(marks.map((mark) => mark.author)).toEqual(["Anna", "Anna"]);
    expect(posts.every((post: any) => post.marks === undefined)).toBe(true);
  });

  it("reads a value the same way outside a post, and never takes a person", () => {
    expect(parseWrittenBy({ agent: "agent:n_1", name: " Pilot " })).toEqual({ agent: "agent:n_1", name: "Pilot" });
    expect(parseWrittenBy({ agent: "person:user_2", name: "Anna" })).toBeNull();
    expect(parseWrittenBy(["agent:n_1", "Pilot"])).toBeNull();
  });
});

describe("when an ask is open, for one reader", () => {
  const parsed = (vector: any) => vector.input.posts.map(({ content, path }: any) => {
    const post = parseThreadPost(content, path);
    if (post.status !== "valid") throw new Error(`Invalid fixture ${path}`);
    return post.post;
  });
  const read = (vector: any, reader: string[] = vector.input.reader) =>
    asksTo(parsed(vector), reader).map(({ id, state, matched, answer }) => ({ id, state, matched, ...(answer ? { answer } : {}) }));
  const named = (id: string) => askVectors.vectors.find((vector: any) => vector.id === id);

  it("is pointed at from the manifest", () => {
    expect((manifest as any).ask_vectors).toBe("asks.json");
    expect(askVectors.format).toBe("ideaspaces-thread-asks/v1");
    expect(askVectors.operation).toBe("asks_to");
  });

  it.each(askVectors.vectors)("reads $id", (vector: any) => {
    expect(read(vector)).toEqual(vector.expected.asks);
  });

  it("holds the seven cases the reading was agreed with", () => {
    const ids = askVectors.vectors.map((vector: any) => vector.id);
    for (const id of [
      "an-ask-is-open-until-answered",
      "a-reply-by-someone-not-asked-leaves-it-open",
      "a-reply-by-the-persons-firefly-leaves-it-open-for-the-person",
      "an-ask-to-a-firefly-is-answered-by-that-firefly",
      "an-ask-to-two-is-open-for-the-one-who-has-not-answered",
      "a-withdrawn-ask-is-not-open",
      "a-post-is-not-an-ask-to-its-own-writer",
    ]) expect(ids).toContain(id);
  });

  it("reads each reader on its own, in any order of the supplied posts", () => {
    const two = named("an-ask-to-two-is-open-for-the-one-who-has-not-answered");
    expect(read(two, ["Anna"])).toEqual([{ id: "msg_ask", state: "answered", matched: ["Anna"], answer: "msg_anna" }]);
    expect(read(two, ["Ben"])).toEqual([]);
    expect(read(two, [])).toEqual([]);
    const firefly = named("a-reply-by-the-persons-firefly-leaves-it-open-for-the-person");
    expect(read(firefly, ["agent:n_0123456789abcdef01234567"])).toEqual([]);
    const until = named("an-ask-is-open-until-answered");
    expect(asksTo([...parsed(until)].reverse(), ["Anna"]).map((ask) => ask.id)).toEqual(["msg_ask", "msg_second"]);
  });

  it("reports a withdrawn ask as withdrawn even when it was answered first, and mutates nothing", () => {
    const withdrawn = named("a-withdrawn-ask-is-not-open");
    const posts = parsed(withdrawn);
    const reply = parseThreadPost("---\nid: msg_late\nin_reply_to: msg_ask\nauthor: Anna\n---\nRead.\n", "_threads/t/2026-11-24T10-00-30-000Z-msg_late.md");
    if (reply.status !== "valid") throw new Error("Invalid fixture");
    const before = JSON.stringify(posts);
    expect(asksTo([...posts, reply.post], ["Anna"])).toEqual([{
      id: "msg_ask", path: posts[0].path, matched: ["Anna"], state: "withdrawn", answer: "msg_late",
    }]);
    expect(JSON.stringify(posts)).toBe(before);
  });
});

describe("a post's files: assets, and the removal kind", () => {
  const C = assetVectors.constants;
  it("is pointed at from the manifest, and its constants and type table are the module's", () => {
    expect((manifest as any).asset_vectors).toBe("assets.json");
    expect(assetVectors.format).toBe("ideaspaces-thread-assets/v1");
    expect([THREAD_ASSET_MAX_BYTES, THREAD_ASSETS_PER_POST, THREAD_ASSET_NAME_MAX_BYTES, THREAD_ASSET_MAX_EDGE,
      THREAD_ASSET_MAX_PIXELS, THREAD_ASSET_DESCRIPTOR_MAX_BYTES, THREAD_ASSETS_DESCRIPTOR_MAX_BYTES])
      .toEqual([C.max_bytes, C.per_post, C.name_max_bytes, C.max_edge, C.max_pixels, C.descriptor_max_bytes, C.descriptors_max_bytes]);
    expect(THREAD_ASSET_TYPES).toEqual(assetVectors.types);
    expect(THREAD_ASSET_ID.source).toBe(assetVectors.file_id_pattern);
    expect({
      png_kept_chunks: [...THREAD_ASSET_PNG_KEPT_CHUNKS], png_icc_name: THREAD_ASSET_ICC_NAME,
      jpeg_dropped_markers: [...THREAD_ASSET_JPEG_DROPPED_MARKERS], webp_kept_chunks: [...THREAD_ASSET_WEBP_KEPT_CHUNKS],
      gif_kept_extensions: [...THREAD_ASSET_GIF_KEPT_EXTENSIONS],
    }).toEqual(assetVectors.clean_rule);
  });

  it.each(assetVectors.vectors)("$operation $id", (vector: any) => {
    const i = vector.input, e = vector.expected;
    switch (vector.operation) {
      case "parse_post": {
        const parsed = parseThreadPost(i.content, i.path);
        expect(parsed.status).toBe(e.status);
        if (parsed.status !== "valid") return;
        expect(parsed.post.kind).toBe(e.kind);
        expect(parsed.post.warnings ?? []).toEqual(e.warnings);
        expect(parsed.post.assets ?? null).toEqual(e.assets);
        expect(parsed.post.removes ?? null).toEqual(e.removes);
        return;
      }
      case "read_served": return void expect(readServedThreadAssets(i.assets)).toEqual(e);
      case "asset_path": return void expect(threadAssetPath(i.descriptor)).toBe(e.path);
      case "match_link": return void expect(matchThreadAssetLink(i.href, i.assets)).toBe(e.index);
      case "valid_name": return void expect(isThreadAssetName(i.name, i.media_type)).toBe(e.valid);
      case "clean_image": {
        const input = new Uint8Array(Buffer.from(i.bytes_base64, "base64"));
        const before = Buffer.from(input).toString("base64");
        const result = cleanThreadAssetImage(i.media_type, input);
        expect(Buffer.from(input).toString("base64")).toBe(before);
        if (e.status === "refused") return void expect(result).toEqual({ status: "refused", reason: e.reason });
        if (result.status !== "clean") throw new Error(`refused: ${result.reason}`);
        expect(Buffer.from(result.bytes).toString("base64")).toBe(e.bytes_base64);
        expect(createHash("sha256").update(result.bytes).digest("hex")).toBe(e.sha256);
        expect([result.width, result.height]).toEqual([e.width, e.height]);
        // One rule, so cleaning twice changes nothing: a clean file is its own name.
        const again = cleanThreadAssetImage(i.media_type, result.bytes);
        expect(again.status === "clean" && Buffer.from(again.bytes).toString("base64")).toBe(e.bytes_base64);
        return;
      }
      default: throw new Error(`Unknown operation ${vector.operation}`);
    }
  });

  it("keeps a served descriptor inside a writer's byte bound", () => {
    for (const vector of assetVectors.vectors.filter((v: any) => v.operation === "read_served")) {
      const kept = readServedThreadAssets(vector.input.assets).assets;
      for (const asset of kept) expect(new TextEncoder().encode(JSON.stringify(asset)).length).toBeLessThanOrEqual(THREAD_ASSET_DESCRIPTOR_MAX_BYTES);
      expect(new TextEncoder().encode(JSON.stringify(kept)).length).toBeLessThanOrEqual(THREAD_ASSETS_DESCRIPTOR_MAX_BYTES);
    }
  });

  it("shows only a raster inline, and never a type outside the table", () => {
    expect(threadAssetInline("image/webp")).toBe(true);
    expect(threadAssetInline("text/csv")).toBe(false);
    expect(threadAssetInline("image/svg+xml")).toBe(false);
  });
});
