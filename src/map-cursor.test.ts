import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseMap, readMemberCursor, type MapBlock } from "./maps.js";
import { parseEntry, selectEntries, type Entry } from "./time.js";

interface CursorVector {
  id: string;
  operation: "member_cursor";
  covers: string[];
  map: Record<string, unknown>;
  member: number;
  sources: Array<{ path: string; content: string }>;
  expected: {
    reading: { status: "ok"; cursor: { id: string } } | { status: "invalid" } | { status: "absent" };
    since?: { status: string; ids?: string[] };
    as_of?: { status: string; ids?: string[] };
  };
}

const mapsManifest = JSON.parse(
  readFileSync(new URL("../conformance/maps/manifest.json", import.meta.url), "utf-8"),
) as { cursor_vectors: string };

const manifest = JSON.parse(
  readFileSync(new URL(`../conformance/maps/${mapsManifest.cursor_vectors}`, import.meta.url), "utf-8"),
) as { format: string; schema: string; required_coverage: string[]; vectors: CursorVector[] };

function entries(sources: CursorVector["sources"]): Entry[] {
  return sources.flatMap((source) => {
    const parsed = parseEntry(source.content, source.path);
    return parsed.status === "valid" ? [parsed.post] : [];
  });
}

describe("Map member cursor vectors", () => {
  it("are pointed at from the Maps manifest and declare every required behavior", () => {
    expect(mapsManifest.cursor_vectors).toBe("cursor.json");
    expect(manifest.format).toBe("ideaspaces-map-cursor/v1");
    expect(manifest.schema).toBe("../../schema/maps.md#how-far-a-member-was-read");
    const covered = new Set(manifest.vectors.flatMap((vector) => vector.covers));
    for (const tag of manifest.required_coverage) expect(covered.has(tag), tag).toBe(true);
    for (const vector of manifest.vectors) for (const tag of vector.covers) expect(manifest.required_coverage).toContain(tag);
  });

  for (const vector of manifest.vectors) {
    it(vector.id, () => {
      const parsed = parseMap(vector.map);
      expect(parsed.status).toBe("valid");
      if (parsed.status !== "valid") return;
      const authored = (vector.map.members as Array<Record<string, unknown>>)[vector.member];
      const member = (parsed.map as MapBlock).members[vector.member] as Record<string, unknown>;
      expect(member.cursor).toEqual(authored.cursor);

      const reading = readMemberCursor(member);
      expect(reading.status).toBe(vector.expected.reading.status);
      if (reading.status !== "ok") return;
      expect(reading).toEqual(vector.expected.reading);

      const supplied = entries(vector.sources);
      for (const [side, window] of [["since", { since: reading.cursor }], ["as_of", { asOf: reading.cursor }]] as const) {
        const want = vector.expected[side];
        if (!want) continue;
        const selection = selectEntries(supplied, window);
        expect(selection.status, side).toBe(want.status);
        if (selection.status === "ok") expect(selection.entries.map((entry) => entry.id), side).toEqual(want.ids);
      }
    });
  }
});

describe("readMemberCursor", () => {
  it("reads absence, a nonempty id, and anything else as invalid", () => {
    expect(readMemberCursor({ address: "thread:x_a" })).toEqual({ status: "absent" });
    expect(readMemberCursor({ address: "thread:x_a", cursor: "msg_b" })).toEqual({ status: "ok", cursor: { id: "msg_b" } });
    for (const bad of ["", "   ", 7, null, { id: "msg_b" }, ["msg_b"]]) {
      expect(readMemberCursor({ address: "thread:x_a", cursor: bad }).status, JSON.stringify(bad)).toBe("invalid");
    }
  });
});
