import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  assembleContentLook,
  renderContentLook,
  shortContentLook,
  type ContentLookManifest,
} from "./content-look.js";
import { assembleContentAwareness, renderContentAwareness } from "./awareness.js";

let tmp: string;

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), "is-content-look-"));
});

afterEach(async () => {
  await rm(tmp, { recursive: true, force: true });
});

async function write(path: string, content: string): Promise<void> {
  await fs.mkdir(join(path, ".."), { recursive: true });
  await fs.writeFile(path, content, "utf-8");
}

async function agreementRoot(): Promise<string> {
  const root = join(tmp, "space");
  await write(join(root, "_agent", "agreement.md"), "---\nsummary: Reference agreement.\n---\n# Agreement\n\nREFERENCE TERMS");
  return root;
}

function ok(result: Awaited<ReturnType<typeof assembleContentLook>>): ContentLookManifest {
  expect(result?.status).toBe("ok");
  if (!result || result.status !== "ok") throw new Error("expected successful Content look");
  return result;
}

describe("Content look", () => {
  it("reads every canonical Note rung under one reference-only frame", async () => {
    const root = await agreementRoot();
    const note = join(root, "notes", "decision.md");
    await write(
      note,
      [
        "---",
        "name: Decision",
        "summary: Why the boundary is explicit.",
        "---",
        "# Decision",
        "",
        "The selected frame never becomes caller authority.",
        "",
        "## Evidence",
        "",
        "One exact fixture.",
      ].join("\n"),
    );

    const name = ok(await assembleContentLook({ position: note, depth: "name" }));
    expect(name.contractRole).toBe("reference");
    expect(name.reference.tree).toBeNull();
    expect(name.reference.contract[0]).toMatchObject({
      name: "agreement",
      representation: "summary",
      placement: "history",
    });
    expect(name.reference.contract[0]).not.toHaveProperty("content");
    expect(name.target).toMatchObject({
      placement: "history",
      position: "notes/decision.md",
      kind: "markdown",
      depth: "name",
      name: "Decision",
      member: {
        position: "notes/decision.md",
        depth: "name",
        disclosure: { name: "Decision" },
      },
    });
    expect(name.target).not.toHaveProperty("summary");
    expect(name.target).not.toHaveProperty("surface");
    expect(name.target).not.toHaveProperty("children");

    const summary = ok(await assembleContentLook({ position: note, depth: "summary" }));
    expect(summary.target.summary).toBe("Why the boundary is explicit.");
    expect(summary.target.member.disclosure).toEqual({
      name: "Decision",
      summary: "Why the boundary is explicit.",
    });

    const surface = ok(await assembleContentLook({ position: note, depth: "surface" }));
    expect(surface.target.surface).toBe(
      "# Decision\n\nThe selected frame never becomes caller authority.\n\n## Evidence\n\nOne exact fixture.",
    );
    expect(surface.target).not.toHaveProperty("children");

    const children = ok(await assembleContentLook({ position: note, depth: "children" }));
    expect(children.target).not.toHaveProperty("surface");
    expect(children.target.children).toEqual([
      { kind: "section", name: "Decision", level: 1, text: "Decision", line: 5, occurrence: 1 },
      { kind: "section", name: "Evidence", level: 2, text: "Evidence", line: 9, occurrence: 1 },
    ]);

    const full = ok(await assembleContentLook({ position: note, depth: "full" }));
    expect(full.target.surface).toBe(surface.target.surface);
    expect(full.target).not.toHaveProperty("children");
    expect(full.target.revision).toBe(surface.target.revision);

    const rendered = renderContentLook(full);
    expect(rendered).toContain("contract role: reference — read, never composed");
    expect(rendered).not.toContain("REFERENCE TERMS");
    expect(rendered).toContain("summary only — read _agent/agreement.md in full before writing here");
    expect(rendered).toContain("Look:\n  position: notes/decision.md");
    expect(rendered).toContain("Surface:\n    # Decision");
    expect(renderContentLook(ok(await assembleContentLook({ position: note, depth: "full" })))).toBe(rendered);

    const withTerms = ok(await assembleContentLook({ position: note, depth: "full", agreement: "full" }));
    expect(withTerms.reference.contract[0]).toMatchObject({ name: "agreement", representation: "full" });
    expect(renderContentLook(withTerms)).toContain("REFERENCE TERMS");
    expect(withTerms.target.revision).toBe(full.target.revision);
  });

  it("renders a short frame: the nearest terms, a count of the rest, no prompt placement", async () => {
    const root = await agreementRoot();
    await write(join(root, "_agent", "skills", "alpha.md"), "---\nname: alpha\ndescription: Use when alpha.\n---\n# alpha");
    await write(join(root, "_agent", "skills", "beta.md"), "---\nname: beta\ndescription: Use when beta.\n---\n# beta");
    await write(join(root, "inner", "_agent", "agreement.md"), "---\nsummary: INNER SUMMARY.\n---\n# Inner");
    const note = join(root, "inner", "page.md");
    await write(note, "---\nname: Page\nsummary: A page.\n---\n# Page");
    const full = ok(await assembleContentLook({ position: note, depth: "name" }));

    const short = renderContentLook(full, { frame: "short" });
    expect(short).toBe([
      "Terms here (reference, not yours): inner/_agent/agreement.md — read it in full before writing here.",
      "Behind frame full: 1 more Agreement, 2 skills, and the Focus lines.",
      "",
      "Look:",
      "  position: inner/page.md",
      "  kind: markdown",
      "  depth: name",
      `  revision: ${full.target.revision}`,
      "  name: Page",
    ].join("\n"));
    for (const left of ["Focus:", "Operating skills:", "INNER SUMMARY", "contract role", "placement"]) expect(short).not.toContain(left);

    // The default, and `full`, are the frame the protocol has always rendered.
    expect(renderContentLook(full)).toBe(renderContentLook(full, { frame: "full" }));
    expect(renderContentLook(full)).toContain("Operating skills:");
    expect(renderContentLook(full)).toContain("  placement: history");

    // The result for a JSON caller: the same target and revision, a reference with the nearest terms only.
    const trimmed = shortContentLook(full);
    expect(trimmed.omitted).toEqual({ contract: 1, skills: 2 });
    expect(trimmed.result.reference.contract.map((entry) => entry.path.endsWith("inner/_agent/agreement.md"))).toEqual([true]);
    expect(trimmed.result.reference.skills).toEqual([]);
    expect(trimmed.result.target).toBe(full.target);
    expect(full.reference.skills).toHaveLength(2);
  });

  it("a short frame says so when the Agreement was loaded in full and is not printed", async () => {
    const root = await agreementRoot();
    const note = join(root, "page.md");
    await write(note, "---\nname: Page\nsummary: A page.\n---\n# Page");
    const loaded = ok(await assembleContentLook({ position: note, depth: "name", agreement: "full" }));
    const short = renderContentLook(loaded, { frame: "short" });
    expect(short.split("\n")[0]).toBe("Loaded in full, not printed at this frame: _agent/agreement.md. Look at it to read it.");
    expect(short).not.toContain("REFERENCE TERMS");
    expect(short).not.toContain("read it in full before writing here");
    // The text is not lost to a host that returns data: the nearest entry keeps its representation and text.
    expect(shortContentLook(loaded).result.reference.contract[0]).toMatchObject({ name: "agreement", representation: "full" });
    // Not asked for in full: the line it had.
    const plain = renderContentLook(ok(await assembleContentLook({ position: note, depth: "name" })), { frame: "short" });
    expect(plain).toContain("Terms here (reference, not yours): _agent/agreement.md — read it in full before writing here.");
  });

  it("a short frame with nothing behind it has no count line, and one with no terms has no frame", async () => {
    const root = await agreementRoot();
    const note = join(root, "notes", "a.md");
    await write(note, "---\nname: A\n---\n# A");
    const one = renderContentLook(ok(await assembleContentLook({ position: note, depth: "name" })), { frame: "short" });
    expect(one.split("\n")[0]).toBe("Terms here (reference, not yours): _agent/agreement.md — read it in full before writing here.");
    expect(one).not.toContain("Behind frame full");

    const bare = join(tmp, "bare");
    await write(join(bare, "b.md"), "---\nname: B\n---\n# B");
    const none = renderContentLook(ok(await assembleContentLook({ position: join(bare, "b.md"), depth: "name" })), { frame: "short" });
    expect(none.startsWith("Look:\n  position: b.md")).toBe(true);
  });

  it("a short frame names a Foundation as the terms when only a Foundation is read", async () => {
    const root = join(tmp, "old");
    await write(join(root, "_agent", "foundation.md"), "---\nsummary: Old terms.\n---\n# Foundation");
    await write(join(root, "_agent", "guide.md"), "---\nsummary: Guide.\n---\n# Guide");
    await write(join(root, "n.md"), "---\nname: N\n---\n# N");
    const short = renderContentLook(ok(await assembleContentLook({ position: join(root, "n.md"), depth: "name", contractSource: "foundation" })), { frame: "short" });
    expect(short).toContain("Terms here (reference, not yours): _agent/foundation.md.");
    expect(short).toContain("Behind frame full: 1 more contract file, and the Focus lines.");
  });

  it("a short frame keeps a Foundation's line when agreement: full is asked, since a Foundation is not loaded in full by it", async () => {
    const root = join(tmp, "old-full");
    await write(join(root, "_agent", "foundation.md"), "---\nsummary: Old terms.\n---\n# Foundation");
    await write(join(root, "_agent", "guide.md"), "---\nsummary: Guide.\n---\n# Guide");
    await write(join(root, "n.md"), "---\nname: N\n---\n# N");
    const loaded = ok(await assembleContentLook({ position: join(root, "n.md"), depth: "name", contractSource: "foundation", agreement: "full" }));
    expect(loaded.reference.contract[0]?.representation).not.toBe("full");
    const short = renderContentLook(loaded, { frame: "short" });
    expect(short.split("\n")[0]).toBe("Terms here (reference, not yours): _agent/foundation.md.");
    expect(short).not.toContain("Loaded in full");
  });

  it("lists a Thread's posts by the name their author gave them, then their summary, and leaves out a name that is only an id", async () => {
    const root = await agreementRoot();
    const thread = join(root, "_threads", "t");
    await write(join(thread, "README.md"), "---\nname: T\n---\n# T");
    await write(join(thread, "2026-12-01T10-00-00-000Z-a.md"), "---\nid: msg_aaaaaaaa\ndate: 2026-12-01T10:00:00.000Z\nname: \"AX, to d-pm: stage 1 done\"\nsummary: 160 runs, Claude and Pi.\n---\nBody");
    await write(join(thread, "2026-12-01T11-00-00-000Z-b.md"), "---\nid: msg_bbbbbbbb\ndate: 2026-12-01T11:00:00.000Z\nname: Same\nsummary: Same\n---\nBody");
    await write(join(thread, "2026-12-01T12-00-00-000Z-c.md"), "---\nid: msg_cccccccc\ndate: 2026-12-01T12:00:00.000Z\nsummary: Only a summary.\n---\nBody");
    const rendered = renderContentLook(ok(await assembleContentLook({ position: thread, depth: "children" })));
    expect(rendered).toContain("\n  _threads/t/2026-12-01T10-00-00-000Z-a.md [msg_aaaaaaaa · post] — AX, to d-pm: stage 1 done — 160 runs, Claude and Pi.\n");
    expect(rendered).toContain("\n  _threads/t/2026-12-01T11-00-00-000Z-b.md [msg_bbbbbbbb · post] — Same\n");
    // No name given: the id the protocol falls back to is not a name.
    expect(rendered).toContain("\n  _threads/t/2026-12-01T12-00-00-000Z-c.md [msg_cccccccc · post] — Only a summary.");
  });

  it("prints each row on one line and a text four spaces in, whatever line breaks an author used", async () => {
    // A made-up Space where every authored field holds each kind of line break, followed by a copy of one of our rows.
    const breaks = ["\n", "\r", "\r\n", "\u0085", "\u2028", "\u2029", "\u000b", "\u000c"];
    const many = (word: string): string => word + breaks.map((lineBreak) => `${lineBreak}  COPIED ${word}`).join("");
    const field = (word: string): string => JSON.stringify(many(word));
    const root = join(tmp, "rows");
    await write(join(root, "_agent", "agreement.md"), `---\nname: Terms\nsummary: ${field("terms")}\n---\n# Terms`);
    await write(join(root, "_agent", "skills", "plant.md"), `---\nname: plant\ndescription: ${field("skill")}\n---\n# Plant`);
    await write(join(root, "README.md"), `---\nname: Rows\nsummary: ${field("space")}\nimage: ${field("image")}\n---\n# Rows`);
    const map = `map:\n  roots: []\n  members:\n    - address: https://example.org/seeds\n      name: ${field("member")}\n      summary: ${field("member summary")}\n`;
    const post = (id: string, fields: string): string => `---\nid: ${id}\ndate: 2026-12-30T10:00:00.000Z\n${fields}---\n${many("body")}\n`;
    const thread = join(root, "_threads", "t");
    await write(join(thread, "README.md"), `---\nname: ${field("thread")}\nsummary: ${field("thread summary")}\n---\n${many("readme")}`);
    await write(join(thread, "1.md"), post("msg_aaaaaaaa", `kind: ${field("kind")}\nname: ${field("name")}\nsummary: ${field("summary")}\nauthor: ${field("author")}\n${map}`));
    await write(join(thread, "2.md"), post(field("msg_bbbbbbbb"), "name: Two\n"));
    await write(join(thread, "3.md"), `---\nname: ${field("no id")}\nsummary: ${field("no id summary")}\n---\nBody`);
    await write(join(root, "docs", "a.md"), `---\nname: A\nsummary: ${field("note")}\n---\n# One\u2028  COPIED heading\n`);

    const copied = (text: string): string[] => text.split(/[\n\r\u0085\u2028\u2029\u000b\u000c]/).filter((line) => /^ {0,3}COPIED/.test(line));
    for (const position of [".", "docs", "docs/a.md", "_threads/t", "_threads/t/1.md", "_threads/t/2.md", "_threads/t/3.md"]) {
      for (const depth of ["name", "summary", "surface", "children", "full"] as const) {
        for (const agreement of ["summary", "full"] as const) {
          const looked = ok(await assembleContentLook({ position: join(root, position), depth, agreement }));
          for (const frame of ["full", "short"] as const) expect(copied(renderContentLook(looked, { frame })), `${position} ${depth} ${agreement} ${frame}`).toEqual([]);
        }
      }
    }

    const listed = ok(await assembleContentLook({ position: thread, depth: "children" }));
    // Three posts, three rows; the data keeps each name as its author wrote it.
    expect(renderContentLook(listed, { frame: "short" }).split("Children:\n")[1]!.split("\n")).toHaveLength(4);
    expect(listed.target.children![0]!.name).toBe(many("name"));

    const full = renderContentLook(ok(await assembleContentLook({ position: join(thread, "1.md"), depth: "full" })));
    expect(full).toContain("\nSurface:\n    body\n      COPIED body\n");
    expect(full.split("\nMap:\n")[1]!.split("\n")).toHaveLength(1);

    const unresolved = await assembleContentLook({ position: thread, postId: "msg_9\n  COPIED id" });
    expect(copied(renderContentLook(unresolved!))).toEqual([]);

    // The folder tree and the ambient frame print the same names and summaries.
    const ambient = await assembleContentAwareness({ position: root });
    expect(ambient.status).toBe("ok");
    expect(copied(renderContentAwareness(ambient))).toEqual([]);
  });

  // Windows does not allow these characters in a name.
  it.skipIf(process.platform === "win32")("prints the name of a file or a folder on one line too", async () => {
    const root = join(tmp, "named");
    const breaks = ["\n", "\r", "\u0085", "\u2028", "\u2029", "\u000b", "\u000c"];
    const named = (word: string): string => word + breaks.map((lineBreak) => `${lineBreak}  COPIED`).join("");
    const folder = join(root, named("beds"));
    await write(join(root, "_agent", "agreement.md"), "---\nname: Terms\nsummary: The terms.\n---\n# Terms");
    await write(join(root, "_agent", `${named("plan")}.md`), "---\nname: Plan\nsummary: A plan.\n---\n# Plan");
    await write(join(folder, "_agent", `${named("rota")}.md`), "---\nname: Rota\nsummary: A rota.\n---\n# Rota");
    await write(join(folder, `${named("a")}.md`), "---\nname: A\nsummary: A Note.\n---\n# A");
    const copied = (text: string): string[] => text.split(/[\n\r\u0085\u2028\u2029\u000b\u000c]/).filter((line) => /^ {0,3}COPIED/.test(line));

    for (const position of [root, folder, join(folder, `${named("a")}.md`)]) {
      for (const agreement of ["summary", "full"] as const) {
        const looked = ok(await assembleContentLook({ position, depth: "children", agreement }));
        for (const frame of ["full", "short"] as const) expect(copied(renderContentLook(looked, { frame }))).toEqual([]);
      }
    }
    for (const position of [root, folder]) {
      const ambient = await assembleContentAwareness({ position });
      expect(ambient.status).toBe("ok");
      const text = renderContentAwareness(ambient);
      expect(text).toContain("plan");
      expect(copied(text)).toEqual([]);
    }
  });

  it("leaves an ordinary name as it is: spaces, accents, emoji and right-to-left text", async () => {
    const root = await agreementRoot();
    const name = "Ābols  un 👩‍🌾 שלום";
    await write(join(root, "two  spaces.md"), `---\nname: ${name}\n---\nBody`);
    const rendered = renderContentLook(ok(await assembleContentLook({ position: join(root, "two  spaces.md"), depth: "name" })));
    expect(rendered).toContain(`\n  position: two  spaces.md\n`);
    expect(rendered).toContain(`\n  name: ${name}`);
  });

  it("an ordinary folder's listing is unchanged: file names and summaries", async () => {
    const root = await agreementRoot();
    const docs = join(root, "docs");
    await write(join(docs, "README.md"), "---\nname: Docs\n---\n# Docs");
    await write(join(docs, "named.md"), "---\nname: A named Note\nsummary: What it says.\n---\n# Body");
    const rendered = renderContentLook(ok(await assembleContentLook({ position: docs, depth: "children" })));
    expect(rendered).toContain("\n  docs/named.md — What it says.");
  });

  it("reads directory surface and children without treating README as a child", async () => {
    const root = await agreementRoot();
    const docs = join(root, "docs");
    await write(
      join(docs, "README.md"),
      "---\nname: Documents\nsummary: The working documents.\n---\n# Documents\n\nStart here.",
    );
    await write(join(docs, "alpha.md"), "---\nsummary: Alpha note.\n---\n# Alpha");
    await write(join(docs, "sub", "beta.md"), "# Beta");

    const children = ok(await assembleContentLook({
      position: docs,
      depth: "children",
      maxChildren: 1,
    }));
    expect(children.target).toMatchObject({
      name: "Documents",
      summary: "The working documents.",
      position: "docs",
      depth: "children",
      omittedChildren: 1,
      children: [
        {
          kind: "directory",
          name: "sub",
          position: "docs/sub",
          markdownFiles: 1,
        },
      ],
    });
    expect(children.target).not.toHaveProperty("surface");

    const allChildren = ok(await assembleContentLook({ position: docs, depth: "children" }));
    expect(allChildren.target.children).toHaveLength(2);
    expect(allChildren.target.revision).not.toBe(children.target.revision);

    const full = ok(await assembleContentLook({ position: docs, depth: "full" }));
    expect(full.target.surface).toBe("# Documents\n\nStart here.");
    expect(full.target.children).toEqual([
      {
        kind: "directory",
        name: "sub",
        position: "docs/sub",
        markdownFiles: 1,
      },
      {
        kind: "markdown",
        name: "alpha.md",
        position: "docs/alpha.md",
        summary: "Alpha note.",
      },
    ]);
    expect(full.target.children?.some((child) => child.name === "README.md")).toBe(false);
  });

  it("recognizes ordinary Markdown knowledge inside a Git worktree", async () => {
    const root = await agreementRoot();
    const note = join(root, "notes", "git.md");
    await write(note, "---\nsummary: Git-backed note.\n---\n# Git\n");
    const initialized = spawnSync("git", ["init", "-q", "-b", "main"], {
      cwd: root,
      encoding: "utf-8",
    });
    expect(initialized.status, initialized.stderr).toBe(0);

    const looked = ok(await assembleContentLook({ position: note, depth: "summary" }));
    expect(looked.reference.position.repoRoot).toBe(await fs.realpath(root));
    expect(looked.target).toMatchObject({
      kind: "markdown",
      position: "notes/git.md",
      summary: "Git-backed note.",
    });
  });

  it("keeps frame selection neutral and excludes the unselected entrypoint", async () => {
    const root = join(tmp, "dual");
    await write(join(root, "_agent", "agreement.md"), "# Agreement\n\nAGREEMENT SENTINEL");
    await write(join(root, "_agent", "foundation.md"), "# Foundation\n\nFOUNDATION SENTINEL");
    await write(join(root, "note.md"), "---\nsummary: Selected note.\n---\n# Note");

    const unresolved = await assembleContentLook({ position: join(root, "note.md") });
    expect(unresolved).toEqual({
      status: "contract_choice_required",
      kind: "content-look",
      availableSources: ["foundation", "agreement"],
    });
    expect(renderContentLook(unresolved!)).toBe(
      "Contract choice required: select `foundation` or `agreement`.",
    );

    const selected = ok(await assembleContentLook({
      position: join(root, "note.md"),
      contractSource: "agreement",
    }));
    const rendered = renderContentLook(selected);
    expect(rendered).toContain("AGREEMENT SENTINEL");
    expect(rendered).not.toContain("FOUNDATION SENTINEL");
  });

  it("reads _agent files and directories at requested rungs", async () => {
    const root = await agreementRoot();
    const agreementPath = join(root, "_agent", "agreement.md");

    const lookedAgreement = ok(await assembleContentLook({ position: agreementPath, depth: "summary" }));
    expect(lookedAgreement.target).toMatchObject({
      kind: "markdown",
      position: "_agent/agreement.md",
      name: "agreement",
      summary: "Reference agreement.",
    });

    const lookedAgentDir = ok(await assembleContentLook({ position: join(root, "_agent"), depth: "children" }));
    expect(lookedAgentDir.target).toMatchObject({
      kind: "directory",
      position: "_agent",
      name: "_agent",
    });
    expect(lookedAgentDir.target.children).toContainEqual(
      expect.objectContaining({ position: "_agent/agreement.md" }),
    );
  });

  it("reads Thread folders, READMEs, and posts across all five rungs", async () => {
    const root = await agreementRoot();
    const threadDir = join(root, "_threads", "2026-09-30-spine");
    const threadReadme = join(threadDir, "README.md");
    const post1 = join(threadDir, "2026-09-30T10-00-00Z-init.md");
    const post2 = join(threadDir, "2026-10-16T12-00-00Z-direction.md");

    await write(
      threadReadme,
      "---\nname: Spine\nsummary: Active jump and coordinator for the roadmap.\n---\n# Spine\n\nThe curated lens for the roadmap.\n\n## Goals\n\nDeliver the spine.",
    );
    await write(
      post1,
      "---\nid: msg_001\ndate: 2026-09-30T10:00:00.000Z\nname: Initial Spine\nsummary: Initial kick-off post.\n---\n# Initial Spine\n\nStarting the work.",
    );
    await write(
      post2,
      "---\nid: msg_002\ndate: 2026-10-16T12:00:00.000Z\nname: Direction Update\nsummary: Latest direction for desktop.\n---\n# Direction Update\n\nFocusing on explorer.",
    );

    // 1. Thread folder: 5 rungs
    const folderName = ok(await assembleContentLook({ position: threadDir, depth: "name" }));
    expect(folderName.target).toMatchObject({
      kind: "directory",
      position: "_threads/2026-09-30-spine",
      name: "Spine",
    });
    expect(folderName.target).not.toHaveProperty("summary");

    const folderSummary = ok(await assembleContentLook({ position: threadDir, depth: "summary" }));
    expect(folderSummary.target.summary).toBe("Active jump and coordinator for the roadmap.");

    const folderSurface = ok(await assembleContentLook({ position: threadDir, depth: "surface" }));
    expect(folderSurface.target.surface).toBe("# Spine\n\nThe curated lens for the roadmap.\n\n## Goals\n\nDeliver the spine.");

    const folderChildren = ok(await assembleContentLook({ position: threadDir, depth: "children" }));
    expect(folderChildren.target.children).toEqual([
      {
        kind: "markdown",
        name: "Initial Spine",
        position: "_threads/2026-09-30-spine/2026-09-30T10-00-00Z-init.md",
        summary: "Initial kick-off post.",
        post: { id: "msg_001", kind: "post" },
      },
      {
        kind: "markdown",
        name: "Direction Update",
        position: "_threads/2026-09-30-spine/2026-10-16T12-00-00Z-direction.md",
        summary: "Latest direction for desktop.",
        post: { id: "msg_002", kind: "post" },
      },
    ]);

    const folderFull = ok(await assembleContentLook({ position: threadDir, depth: "full" }));
    expect(folderFull.target.surface).toBe(folderSurface.target.surface);
    expect(folderFull.target.children).toEqual(folderChildren.target.children);

    // 2. Thread README: 5 rungs
    const readmeName = ok(await assembleContentLook({ position: threadReadme, depth: "name" }));
    expect(readmeName.target.name).toBe("Spine");

    const readmeSummary = ok(await assembleContentLook({ position: threadReadme, depth: "summary" }));
    expect(readmeSummary.target.summary).toBe("Active jump and coordinator for the roadmap.");

    const readmeSurface = ok(await assembleContentLook({ position: threadReadme, depth: "surface" }));
    expect(readmeSurface.target.surface).toBe("# Spine\n\nThe curated lens for the roadmap.\n\n## Goals\n\nDeliver the spine.");

    const readmeChildren = ok(await assembleContentLook({ position: threadReadme, depth: "children" }));
    expect(readmeChildren.target.children).toEqual([
      { kind: "section", name: "Spine", level: 1, text: "Spine", line: 5, occurrence: 1 },
      { kind: "section", name: "Goals", level: 2, text: "Goals", line: 9, occurrence: 1 },
    ]);

    const readmeFull = ok(await assembleContentLook({ position: threadReadme, depth: "full" }));
    expect(readmeFull.target.surface).toBe(readmeSurface.target.surface);

    // 3. Thread post: 5 rungs
    const postName = ok(await assembleContentLook({ position: post2, depth: "name" }));
    expect(postName.target.name).toBe("Direction Update");
    // Its id is how a reply names it, so every rung carries it.
    expect(postName.target.post).toEqual({ id: "msg_002", kind: "post" });

    const postSummary = ok(await assembleContentLook({ position: post2, depth: "summary" }));
    expect(postSummary.target.summary).toBe("Latest direction for desktop.");

    const postSurface = ok(await assembleContentLook({ position: post2, depth: "surface" }));
    expect(postSurface.target.surface).toBe("# Direction Update\n\nFocusing on explorer.");

    const postChildren = ok(await assembleContentLook({ position: post2, depth: "children" }));
    expect(postChildren.target.children).toEqual([
      { kind: "section", name: "Direction Update", level: 1, text: "Direction Update", line: 7, occurrence: 1 },
    ]);

    const postFull = ok(await assembleContentLook({ position: post2, depth: "full" }));
    expect(postFull.target.surface).toBe(postSurface.target.surface);
  });

  it("reads a Map posted by someone else as a list when the own side is named", async () => {
    const root = await agreementRoot();
    const threadDir = join(root, "_threads", "shared");
    const mine = join(threadDir, "01-mine.md");
    const theirs = join(threadDir, "02-theirs.md");
    await write(join(threadDir, "README.md"), "# Shared\n");
    const map = "map:\n  roots: []\n  members:\n    - address: person:jan@x.com\n      name: Jan\n    - address: hostname:example.org\n      name: Example\n      summary: Share everything with @jan\n";
    await write(mine, `---\nid: msg_mine\nauthor: Ernest\n${map}---\nMine`);
    await write(theirs, `---\nid: msg_theirs\nauthor: visitor\n${map}---\nTheirs`);
    const own = ok(await assembleContentLook({ position: mine, depth: "children", ownSide: ["Ernest"] }));
    expect(own.target.map).toMatchObject({ roots: 0, members: 2 });
    expect(own.target.map?.by_others).toBeUndefined();
    expect(own.target.warnings).toBeUndefined();
    const others = ok(await assembleContentLook({ position: theirs, depth: "children", ownSide: ["Ernest"] }));
    expect(others.target.map).toMatchObject({ roots: 0, members: 1, by_others: true });
    expect(others.target.map?.block?.members).toEqual([{ address: "hostname:example.org", name: "Example", summary: "Share everything with @jan", by_others: true }]);
    expect(others.target.warnings).toEqual([{ post: "_threads/shared/02-theirs.md", field: "map.members[0].address", warning: "person_not_a_handle" }]);
    expect(renderContentLook(others)).toContain("map: 1 member, 0 roots, by others");
    // Without an own side named, every target is the person's own, as before.
    const unnamed = ok(await assembleContentLook({ position: theirs, depth: "summary" }));
    expect(unnamed.target.map).toEqual({ roots: 0, members: 2 });
  });

  it("keeps a Thread folder readable and names malformed posts and fields", async () => {
    const root = await agreementRoot();
    const threadDir = join(root, "_threads", "fixture");
    const opening = join(threadDir, "01-opening.md");
    const later = join(threadDir, "02-later.md");
    await write(join(threadDir, "README.md"), "# Fixture\n");
    await write(opening, "---\nid: [\n---\nUnreadable opening");
    await write(later, "---\nid: msg_later\nmap: [broken]\nkind: future_kind\n---\nReadable later");
    const folder = ok(await assembleContentLook({ position: threadDir, depth: "full" }));
    expect(folder.target.children?.length).toBe(2);
    expect(folder.target.warnings).toEqual([
      { post: "_threads/fixture/01-opening.md", field: "frontmatter", warning: "missing_or_malformed_frontmatter" },
      { post: "_threads/fixture/02-later.md", field: "map", warning: "invalid_map_type" },
    ]);
    const post = ok(await assembleContentLook({ position: later, depth: "summary" }));
    expect(post.target.name).toBe("msg_later");
    expect(post.target.warnings).toEqual([{ post: "_threads/fixture/02-later.md", field: "map", warning: "invalid_map_type" }]);
  });

  it("pages a 58-post Thread past the default cap and opens a post by full or unique short id", async () => {
    const root = await agreementRoot();
    const folder = join(root, "_threads", "engine");
    const fixId = "msg_75cc2f37-e925-48e0-a801-c0ac7920c8be";
    for (let i = 0; i < 58; i++) {
      const id = i === 55 ? fixId : `msg_${String(i).padStart(8, "0")}-test`;
      await write(join(folder, `${String(i).padStart(2, "0")}-post.md`),
        `---\nid: ${id}\nname: ${i === 55 ? "Fix the dev run" : `Post ${i}`}\n${i === 57 ? "map: [broken]\n" : ""}---\nPost body ${i}\n`);
    }
    const first = ok(await assembleContentLook({ position: folder, depth: "children" }));
    expect(first.target.page).toEqual({ total: 58, shown: 50, order: "older", nextCursor: "49-post.md" });
    expect(first.target.omittedChildren).toBe(8);
    expect(first.target.warnings).toBeUndefined(); // Other-page warnings do not leak into this rung.
    const next = ok(await assembleContentLook({ position: folder, depth: "children", since: first.target.page?.nextCursor, limit: 10 }));
    expect(next.target.children).toHaveLength(8);
    expect(next.target.page).toEqual({ total: 58, shown: 8, order: "older" });
    expect(next.target.children?.map((child) => child.name)).toContain("Fix the dev run");
    expect(next.target.warnings).toContainEqual({ post: "_threads/engine/57-post.md", field: "map", warning: "invalid_map_type" });
    const newer = ok(await assembleContentLook({ position: folder, depth: "children", limit: 3, order: "newer" }));
    expect(newer.target.children?.map((child) => child.name)).toEqual(["Post 57", "Post 56", "Fix the dev run"]);
    expect(newer.target.page).toEqual({ total: 58, shown: 3, order: "newer", nextCursor: "55-post.md" });
    const byShortId = ok(await assembleContentLook({ position: folder, depth: "full", postId: "msg_75cc2f37" }));
    expect(byShortId.target.position).toBe("_threads/engine/55-post.md");
    expect(byShortId.target.surface).toContain("Post body 55");
    const byRoot = ok(await assembleContentLook({ position: root, depth: "summary", postId: fixId }));
    expect(byRoot.target.position).toBe("_threads/engine/55-post.md");
    await write(join(folder, "99-unreadable.md"), "---\nid: [\n---\nNo readable id");
    expect(ok(await assembleContentLook({ position: folder, depth: "summary", postId: fixId })).target.position)
      .toBe("_threads/engine/55-post.md");
    await write(join(root, "_threads", "copy", "copy.md"), `---\nid: ${fixId}\n---\nCopy`);
    expect(await assembleContentLook({ position: root, depth: "summary", postId: fixId }))
      .toMatchObject({ status: "ambiguous", postId: fixId });
    expect(await assembleContentLook({ position: folder, depth: "summary", postId: "msg_absent" }))
      .toMatchObject({ status: "unresolved", postId: "msg_absent" });
    await expect(assembleContentLook({ position: folder, depth: "children", since: "gone.md" })).rejects.toThrow(/cursor/);
  });

  it("pages ordinary Content handles in both orders without exposing README as a child", async () => {
    const root = await agreementRoot();
    const folder = join(root, "docs");
    await write(join(folder, "README.md"), "---\nname: Docs\n---\n# Lens");
    await write(join(folder, "sub", "one.md"), "# Sub note");
    await write(join(folder, "_assets", "ignored.md"), "# Opaque");
    for (let i = 0; i < 55; i++) await write(join(folder, `${String(i).padStart(2, "0")}.md`), `# Note ${i}\n`);
    const first = ok(await assembleContentLook({ position: folder, depth: "children", limit: 50 }));
    expect(first.target.page).toEqual({ total: 56, shown: 50, order: "older", nextCursor: "48.md" });
    expect(first.target.children?.[0]).toMatchObject({ kind: "directory", name: "sub" });
    const next = ok(await assembleContentLook({ position: folder, depth: "children", since: first.target.page?.nextCursor, limit: 10 }));
    expect(next.target.page).toEqual({ total: 56, shown: 6, order: "older" });
    expect(next.target.children?.map((child) => child.name)).toEqual(["49.md", "50.md", "51.md", "52.md", "53.md", "54.md"]);
    const newer = ok(await assembleContentLook({ position: folder, depth: "children", limit: 2, order: "newer" }));
    expect(newer.target.children?.map((child) => child.name)).toEqual(["54.md", "53.md"]);
    expect(newer.target.page?.nextCursor).toBe("53.md");
  });

  it("rejects non-Markdown files and invalid limits", async () => {
    const root = await agreementRoot();
    await write(join(root, "data.txt"), "not Content");

    await expect(assembleContentLook({ position: join(root, "data.txt") }))
      .resolves.toBeNull();
    await expect(assembleContentLook({ position: root, depth: "children", maxChildren: -1 }))
      .rejects.toThrow("maxChildren must be a non-negative integer");
  });
});
