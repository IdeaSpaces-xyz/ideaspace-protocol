import { describe, it, expect } from "vitest";
import { listSkills, readSkill } from "./skills.js";

const EXPECTED = [
  "awareness",
  "capture",
  "form-perspective",
  "form-primitive",
  "guide",
  "guide-bigger-picture",
  "guide-jobs",
  "guide-story",
  "guide-working",
  "make-a-board",
  "migrate-to-agreement",
  "purpose-elicitation",
  "repo-context",
  "writing",
].sort();

describe("listSkills", () => {
  it("returns the 14 catalog entries, each with a description", async () => {
    const skills = await listSkills();
    expect(skills.map((s) => s.name)).toEqual(EXPECTED);
    for (const s of skills) {
      expect(s.description, `${s.name} should have a description`).toBeTruthy();
    }
  });
});

describe("readSkill", () => {
  it("returns full content + description for a known skill", async () => {
    const skill = await readSkill("awareness");
    expect(skill.name).toBe("awareness");
    expect(skill.description).toMatch(/alignment/i);
    expect(skill.content).toContain("# Awareness — Delta Protocol");
  });

  it("throws for an unknown skill", async () => {
    await expect(readSkill("does-not-exist")).rejects.toThrow(/Unknown skill/);
  });

  it("rejects path-traversal names", async () => {
    await expect(readSkill("../package")).rejects.toThrow(/Invalid skill name/);
  });

  it("every guidance rung ends with where to go deeper", async () => {
    const handoffs: Record<string, RegExp> = {
      "guide-story": /guide-jobs/,
      "guide-jobs": /guide-working/,
      "guide-working": /guide-bigger-picture/,
      "guide-bigger-picture": /SPEC\.md/,
    };
    for (const [name, next] of Object.entries(handoffs)) {
      const { content } = await readSkill(name);
      expect(next.test(content), `${name} should hand off deeper`).toBe(true);
    }
  });
});

describe("neutralization guard", () => {
  it("no Keeper-specific tool tokens leak into the shipped catalog", async () => {
    const skills = await listSkills();
    // Tool-name tokens that must not survive the port. Plain English uses of
    // "search"/"navigate" (e.g. "filtered search", "reader navigation") are fine
    // — these patterns target the tool identifiers specifically.
    const forbidden = [
      /`navigate`/,
      /`search`/,
      /apply_perspective/,
      /scrape_url/,
      /resolve_agent/,
      /grep_sections/,
      /list_tags/,
      /\bkeeper\b/i,
      // No implementation names — this repo is the shape, not a platform.
      /sw[_-]space/i,
    ];
    for (const { name } of skills) {
      const { content } = await readSkill(name);
      for (const pat of forbidden) {
        expect(pat.test(content), `${name} contains forbidden token ${pat}`).toBe(false);
      }
    }
  });
});
