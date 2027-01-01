import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { assembleContentLook, renderContentLook } from "./content-look.js";

const vectors = JSON.parse(readFileSync(new URL("../conformance/content-look/paging.json", import.meta.url), "utf8"));
let root: string;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "is-look-paging-vector-"));
  await fs.mkdir(join(root, "_agent"), { recursive: true });
  await fs.writeFile(join(root, "_agent/agreement.md"), "---\nname: Paging fixture\n---\n# Fixture\n");
  const thread = join(root, vectors.fixture.thread);
  await fs.mkdir(thread, { recursive: true });
  for (let i = 0; i < vectors.fixture.post_count; i++) {
    const fix = i === vectors.fixture.fix_index;
    const id = fix ? vectors.fixture.fix_id : `msg_${String(i).padStart(8, "0")}-fixture`;
    // The fixed post declares a kind and an author; the others leave both to their defaults.
    const declared = fix ? `kind: ${vectors.fixture.fix_kind}\nsupersedes: msg_00000054-fixture\nauthor: ${vectors.fixture.fix_author}\n` : "";
    await fs.writeFile(join(thread, `${String(i).padStart(2, "0")}-post.md`),
      `---\nid: ${id}\n${declared}name: Post ${i}\n---\n${fix ? "Fixed dev run" : `Post ${i}`}\n`);
  }
  // Posts that name who wrote them in each way a reader meets.
  const writers = join(root, vectors.fixture.writer_thread);
  await fs.mkdir(writers, { recursive: true });
  for (const [file, content] of Object.entries(vectors.fixture.writer_posts)) await fs.writeFile(join(writers, file), content as string);
  const docs = join(root, vectors.fixture.ordinary_directory);
  await fs.mkdir(join(docs, "sub"), { recursive: true });
  await fs.writeFile(join(docs, "README.md"), "# Folder surface\n");
  await fs.writeFile(join(docs, "sub", "one.md"), "# Nested\n");
  for (let i = 0; i < vectors.fixture.ordinary_note_count; i++) {
    await fs.writeFile(join(docs, `${String(i).padStart(2, "0")}.md`), `# Note ${i}\n`);
  }
  // A folder that keeps time by its Agreement: older Notes without an id, then dated entries with one.
  const memory = join(root, vectors.fixture.time_folder);
  await fs.mkdir(join(memory, "_agent"), { recursive: true });
  await fs.writeFile(join(memory, "_agent/agreement.md"), vectors.fixture.time_agreement);
  for (let i = 0; i < vectors.fixture.time_note_count; i++) {
    await fs.writeFile(join(memory, `2026-11-0${i + 1}-note-${i}.md`), `---\nname: Note ${i}\n---\nA lesson kept as a Note.\n`);
  }
  for (let i = 0; i < vectors.fixture.time_entry_count; i++) {
    const id = `${vectors.fixture.time_entry_id_prefix}${i}`;
    const declared = i === 1 ? `kind: correction\nsupersedes: ${vectors.fixture.time_entry_id_prefix}0\nauthor: Integrator\n` : "";
    await fs.writeFile(join(memory, `2026-11-1${i}T10-00-00-000Z-${id}.md`), `---\nid: ${id}\n${declared}name: Lesson ${i}\n---\nLesson ${i}\n`);
  }
  // A folder whose Agreement says keeps_time in a form that is not the boolean true keeps no time.
  const scratch = join(root, vectors.fixture.time_untimed_folder);
  await fs.mkdir(join(scratch, "_agent"), { recursive: true });
  await fs.writeFile(join(scratch, "_agent/agreement.md"), vectors.fixture.time_untimed_agreement);
  await fs.writeFile(join(scratch, "2026-11-11T10-00-00-000Z-msg_mem00000001.md"), "---\nid: msg_mem00000001\n---\nNot an entry here.\n");
});
afterAll(async () => { if (root) await rm(root, { recursive: true, force: true }); });

describe("language-neutral Content look page vectors", () => {
  it("publishes a second-implementation page and id fixture", () => {
    expect(vectors.format).toBe("ideaspaces-content-look-paging/v1");
    expect(vectors.vectors.length).toBeGreaterThanOrEqual(7);
  });
  it.each(vectors.vectors)("executes $id", async (vector: any) => {
    const result = await assembleContentLook({
      position: join(root, vector.target), depth: vector.depth,
      ...(vector.limit !== undefined ? { limit: vector.limit } : {}),
      ...(vector.since !== undefined ? { since: vector.since } : {}),
      ...(vector.order !== undefined ? { order: vector.order } : {}),
      ...(vector.postId !== undefined ? { postId: vector.postId } : {}),
    });
    expect(result?.status).toBe(vector.expected.status);
    if (!result || result.status !== "ok") return;
    if (vector.expected.page) expect(result.target.page).toEqual(vector.expected.page);
    if (vector.expected.omitted !== undefined) expect(result.target.omittedChildren).toBe(vector.expected.omitted);
    if (vector.expected.position) expect(result.target.position).toBe(vector.expected.position);
    if (vector.expected.surface_contains) expect(result.target.surface).toContain(vector.expected.surface_contains);
    const names = result.target.children?.map((child) => child.kind === "section" ? child.name : child.position.split("/").at(-1));
    if (vector.expected.first) expect(names?.[0]).toBe(vector.expected.first);
    if (vector.expected.last) expect(names?.at(-1)).toBe(vector.expected.last);
    if (vector.expected.contains) expect(names).toContain(vector.expected.contains);
    // A post's own id, kind, author and writer, on its handle in a children list and on the post itself.
    for (const [file, post] of Object.entries(vector.expected.post_handles ?? {})) {
      const child = result.target.children?.find((item) => item.kind !== "section" && item.position.endsWith(`/${file}`));
      expect(child).toBeDefined();
      // `null` in the vector means the handle carries no post: an ordinary Note in a folder that keeps time.
      expect(child && child.kind !== "section" ? child.post ?? null : undefined).toEqual(post);
    }
    if (vector.expected.post) expect(result.target.post).toEqual(vector.expected.post);
    if (vector.expected.no_post) expect(result.target).not.toHaveProperty("post");
    if (vector.expected.no_warnings) expect(result.target).not.toHaveProperty("warnings");
    const rendered = renderContentLook(result);
    for (const line of vector.expected.render_contains ?? []) expect(rendered.split("\n")).toContain(line);
  });
});
