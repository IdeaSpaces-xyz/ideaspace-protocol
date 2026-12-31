/**
 * Authored text as the canonical renderers print it. A row of ours is one line, and text of more than
 * one line is indented under its heading, so what an author wrote is never read as a row of ours.
 * Only what is printed changes: a result's data keeps every value as authored.
 */

/** Line breaks of every kind, tabs and other control characters. */
const BREAKS_AND_CONTROLS = /[\p{Cc}\p{Zl}\p{Zp}]+/gu;
const LINE_BREAKS = /\r\n?|[\u000b\u000c\u0085\u2028\u2029]/g;
/** Control characters other than a tab and a line feed. */
const OTHER_CONTROLS = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g;
/** Characters that reorder the text around them, and invisible tags. */
const UNSEEN = /[\u202a-\u202e\u2066-\u2069\u{e0000}-\u{e007f}]/gu;

/** A name, a summary, a path or an address in a row: one line. Ordinary spaces stay as they are. */
export function printedLine(value: string): string {
  return value.replace(UNSEEN, "").replace(BREAKS_AND_CONTROLS, " ");
}

/** The lines of a longer text, for a renderer to indent each one; every kind of line break ends a line. */
export function printedLines(value: string): string[] {
  return value.replace(LINE_BREAKS, "\n").replace(OTHER_CONTROLS, "").replace(UNSEEN, "").trimEnd().split("\n");
}
