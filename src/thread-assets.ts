/**
 * A post's files (`assets`): the descriptor a post carries about each file, never its bytes, and the
 * limits and type table every client shares. One shape in a local Thread and on a hosted service: a
 * local file lives at `_assets/<sha256>.<ext>` in the Thread's own folder, derived from the
 * descriptor, and a hosted file is addressed by its Thread and its `id`. Pure and browser-safe.
 */

import { POST_ID } from "./post-links.js";

/** The most bytes one file may hold after processing, on every client and the service. */
export const THREAD_ASSET_MAX_BYTES = 200_000;
/** The most files one post carries. */
export const THREAD_ASSETS_PER_POST = 4;
/** The longest original filename, in UTF-8 bytes. */
export const THREAD_ASSET_NAME_MAX_BYTES = 128;
/** The longest edge of a picture, in pixels, and its most pixels. */
export const THREAD_ASSET_MAX_EDGE = 4096;
export const THREAD_ASSET_MAX_PIXELS = 16_000_000;
/** A writer's bound on one encoded descriptor, and on a post's four together, in UTF-8 bytes. */
export const THREAD_ASSET_DESCRIPTOR_MAX_BYTES = 1024;
export const THREAD_ASSETS_DESCRIPTOR_MAX_BYTES = 4096;

/**
 * The types a file may have, each with the one extension its local copy takes and the filename
 * extensions that name it. Only a raster is shown inline; every other file is a download, and a CSV or
 * JSON file is never previewed as a table.
 */
export const THREAD_ASSET_TYPES = {
  "image/png": { ext: "png", extensions: ["png"], inline: true },
  "image/jpeg": { ext: "jpg", extensions: ["jpg", "jpeg"], inline: true },
  "image/webp": { ext: "webp", extensions: ["webp"], inline: true },
  "image/gif": { ext: "gif", extensions: ["gif"], inline: true },
  "text/plain": { ext: "txt", extensions: ["txt", "log"], inline: false },
  "text/markdown": { ext: "md", extensions: ["md"], inline: false },
  "text/csv": { ext: "csv", extensions: ["csv"], inline: false },
  "application/json": { ext: "json", extensions: ["json"], inline: false },
} as const satisfies Record<string, { ext: string; extensions: readonly string[]; inline: boolean }>;

export type ThreadAssetMediaType = keyof typeof THREAD_ASSET_TYPES;

/**
 * A hosted file id: `f_`, then the host's characters. Opaque in length, as a hosted Thread id is: check
 * this pattern and never a length.
 */
export const THREAD_ASSET_ID = /^f_[A-Za-z0-9_-]+$/;

/** What a post says about one file: the same keys in a local post and in a hosted one. */
export interface ThreadAssetDescriptor {
  /** The original filename, shown to people. */
  name: string;
  media_type: string;
  /** The size of the accepted bytes. */
  bytes: number;
  /** Lowercase hex SHA-256 of the accepted bytes; also the local file's name. */
  sha256: string;
  /** A picture's size, when given; both or neither. */
  width?: number;
  height?: number;
}

/** A post authored to a hosted service names a file it staged by id; the service fills in the rest. */
export interface ThreadAssetReference {
  id: string;
}

export type AuthoredThreadAsset = ThreadAssetDescriptor | ThreadAssetReference;

/** A hosted post's file, as a reader keeps it. A removed or unknown file keeps no name, type, size or hash. */
export type ServedThreadAsset =
  | ({ id: string; post_id: string; state: "available" } & ThreadAssetDescriptor)
  | { id: string; post_id: string; state: "removed"; removed_by?: string }
  | { id: string; post_id: string; state: "unavailable" };

const NAME_BREAK = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\\/]/u;
const SHA256 = /^[0-9a-f]{64}$/;
const MEDIA_TYPE = /^[a-z0-9][a-z0-9.+-]*\/[a-z0-9][a-z0-9.+-]*$/;
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const utf8Length = (s: string): number => new TextEncoder().encode(s).length;

/** Whether a media type is in the table. */
export function isThreadAssetMediaType(type: string): type is ThreadAssetMediaType {
  return Object.hasOwn(THREAD_ASSET_TYPES, type);
}

/** Whether a file of this type is shown inline. An unknown type is a download. */
export function threadAssetInline(type: string): boolean {
  return isThreadAssetMediaType(type) && THREAD_ASSET_TYPES[type].inline;
}

/**
 * Whether an original filename may be kept: nonempty, at most 128 UTF-8 bytes, Unicode NFC, no
 * leading or trailing space, no path separator, no control, format or line-break character, not `.`
 * or `..`, and ending in one of its type's extensions (compared without case). A writer refuses any
 * other name; it never repairs one.
 */
export function isThreadAssetName(name: unknown, type: string): boolean {
  if (typeof name !== "string" || !name || name !== name.trim() || name === "." || name === "..") return false;
  if (name.normalize("NFC") !== name || utf8Length(name) > THREAD_ASSET_NAME_MAX_BYTES || NAME_BREAK.test(name)) return false;
  if (!isThreadAssetMediaType(type)) return true;
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  return (THREAD_ASSET_TYPES[type].extensions as readonly string[]).includes(ext);
}

/**
 * Read one descriptor: `name`, `media_type`, `bytes` and `sha256`, and a picture's `width` and
 * `height` when given. Other keys are ignored. `knownTypeOnly` refuses a type outside the table, as a
 * local post must, since its file is found by its type's extension.
 */
export function parseThreadAssetDescriptor(value: unknown, knownTypeOnly = true): ThreadAssetDescriptor | null {
  if (!record(value)) return null;
  const { name, media_type, bytes, sha256, width, height } = value;
  if (typeof media_type !== "string" || !MEDIA_TYPE.test(media_type)) return null;
  if (knownTypeOnly && !isThreadAssetMediaType(media_type)) return null;
  if (!isThreadAssetName(name, media_type)) return null;
  if (typeof bytes !== "number" || !Number.isInteger(bytes) || bytes < 1 || bytes > THREAD_ASSET_MAX_BYTES) return null;
  if (typeof sha256 !== "string" || !SHA256.test(sha256)) return null;
  const sized = width !== undefined || height !== undefined;
  if (sized) {
    if (!threadAssetInline(media_type)) return null;
    const edge = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= THREAD_ASSET_MAX_EDGE;
    if (!edge(width) || !edge(height) || (width as number) * (height as number) > THREAD_ASSET_MAX_PIXELS) return null;
  }
  return { name: name as string, media_type, bytes, sha256, ...(sized ? { width: width as number, height: height as number } : {}) };
}

/** Warnings from reading a post's `assets`: `field` is `assets` for the whole field, `assets[i]` for one entry. */
export interface ThreadAssetWarning {
  field: string;
  warning: "invalid_assets" | "too_many_assets" | "invalid_asset" | "unknown_media_type" | "duplicate_asset";
}

/**
 * Read a post's authored `assets`: a list of at most four entries, each a local descriptor or a hosted
 * reference `{id}`. A bad entry is skipped and named; a repeat (same `id`, or same `sha256`) is skipped;
 * a value that is not a list, or more than four good entries, drops the field. An empty list carries no
 * files. `null` means the field is dropped.
 */
export function parseAuthoredThreadAssets(value: unknown): { assets: AuthoredThreadAsset[] | null; warnings: ThreadAssetWarning[] } {
  if (!Array.isArray(value)) return { assets: null, warnings: [{ field: "assets", warning: "invalid_assets" }] };
  const warnings: ThreadAssetWarning[] = [];
  const kept: AuthoredThreadAsset[] = [];
  const seen = new Set<string>();
  value.forEach((entry, i) => {
    const field = `assets[${i}]`;
    let asset: AuthoredThreadAsset | null = null;
    if (record(entry) && "id" in entry) {
      asset = typeof entry.id === "string" && THREAD_ASSET_ID.test(entry.id) ? { id: entry.id } : null;
    } else {
      asset = parseThreadAssetDescriptor(entry);
      if (!asset && parseThreadAssetDescriptor(entry, false)) {
        warnings.push({ field, warning: "unknown_media_type" });
        return;
      }
    }
    if (!asset) return void warnings.push({ field, warning: "invalid_asset" });
    const key = "id" in asset ? `id:${asset.id}` : `sha256:${asset.sha256}`;
    if (seen.has(key)) return void warnings.push({ field, warning: "duplicate_asset" });
    seen.add(key);
    kept.push(asset);
  });
  if (kept.length > THREAD_ASSETS_PER_POST) return { assets: null, warnings: [...warnings, { field: "assets", warning: "too_many_assets" }] };
  return { assets: kept, warnings };
}

/** Why a reader skipped one of a hosted post's files. */
export interface ServedThreadAssetSkip {
  /** The entry's index, or `null` when the whole value is not a list. */
  index: number | null;
  reason: "not_a_list" | "invalid_entry" | "invalid_descriptor" | "duplicate_id" | "over_limit";
}

/**
 * Read a hosted post's top-level `assets`, as the service serves it. Tolerant: a bad entry is skipped
 * and named, and the read never fails. An available file needs a valid descriptor; a type outside the
 * table is kept, as a download. A removed file keeps only `id`, `post_id`, `state` and `removed_by`:
 * a reader never keeps or shows a removed file's name, type, size or hash, even when they are sent.
 * Any other state reads as `unavailable`. Entries past the fourth are skipped.
 */
export function readServedThreadAssets(value: unknown): { assets: ServedThreadAsset[]; skipped: ServedThreadAssetSkip[] } {
  if (!Array.isArray(value)) return { assets: [], skipped: value === undefined || value === null ? [] : [{ index: null, reason: "not_a_list" }] };
  const assets: ServedThreadAsset[] = [];
  const skipped: ServedThreadAssetSkip[] = [];
  const seen = new Set<string>();
  value.forEach((entry, index) => {
    if (!record(entry) || typeof entry.id !== "string" || !THREAD_ASSET_ID.test(entry.id) ||
        typeof entry.post_id !== "string" || !POST_ID.test(entry.post_id) || typeof entry.state !== "string") {
      return void skipped.push({ index, reason: "invalid_entry" });
    }
    if (seen.has(entry.id)) return void skipped.push({ index, reason: "duplicate_id" });
    if (assets.length >= THREAD_ASSETS_PER_POST) return void skipped.push({ index, reason: "over_limit" });
    const { id, post_id, state } = entry;
    if (state === "available") {
      const descriptor = parseThreadAssetDescriptor(entry, false);
      if (!descriptor) return void skipped.push({ index, reason: "invalid_descriptor" });
      assets.push({ id, post_id, state, ...descriptor });
    } else if (state === "removed") {
      const by = typeof entry.removed_by === "string" && POST_ID.test(entry.removed_by) ? { removed_by: entry.removed_by } : {};
      assets.push({ id, post_id, state, ...by });
    } else {
      assets.push({ id, post_id, state: "unavailable" });
    }
    seen.add(id);
  });
  return { assets, skipped };
}

/** Where a file lives in a local Thread, relative to the Thread's folder: `_assets/<sha256>.<ext>`. Null for a type outside the table. */
export function threadAssetPath(descriptor: Pick<ThreadAssetDescriptor, "media_type" | "sha256">): string | null {
  if (!isThreadAssetMediaType(descriptor.media_type) || !SHA256.test(descriptor.sha256)) return null;
  return `_assets/${descriptor.sha256}.${THREAD_ASSET_TYPES[descriptor.media_type].ext}`;
}

/**
 * Which of a post's files a link in its body shows: the index of the descriptor whose
 * `_assets/<sha256>.<ext>` the link names exactly (a leading `./` allowed), else `null`. A link is a
 * reference and never binds a file; a removed or unavailable file is never matched. The same link reads
 * the same in a local Thread and on a hosted one.
 */
export function matchThreadAssetLink(href: string, assets: readonly (ThreadAssetDescriptor | ServedThreadAsset | ThreadAssetReference)[]): number | null {
  const target = href.startsWith("./") ? href.slice(2) : href;
  const index = assets.findIndex((asset) => {
    if (!("sha256" in asset) || ("state" in asset && asset.state !== "available")) return false;
    return threadAssetPath(asset) === target;
  });
  return index < 0 ? null : index;
}

/**
 * Read a `removal` entry's `removes`: the ids of the files it removes, at least one and at most four,
 * each `{id}`. Other keys are ignored and never kept, so a removal never carries a name or a hash.
 * `null` when the value is malformed.
 */
export function parseThreadAssetRemovals(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > THREAD_ASSETS_PER_POST) return null;
  const ids: string[] = [];
  for (const entry of value) {
    if (!record(entry) || typeof entry.id !== "string" || !THREAD_ASSET_ID.test(entry.id) || ids.includes(entry.id)) return null;
    ids.push(entry.id);
  }
  return ids;
}

/**
 * The PNG chunks a clean file keeps: what draws the picture and its colour, never what describes it.
 * `iCCP` is kept with its free-text name replaced by {@link THREAD_ASSET_ICC_NAME}. Every other
 * ancillary chunk is dropped (text, `eXIf`, `tIME`, `iDOT`, `sPLT` among them).
 */
export const THREAD_ASSET_PNG_KEPT_CHUNKS = [
  "IHDR", "PLTE", "IDAT", "IEND", "tRNS", "cHRM", "gAMA", "iCCP", "sRGB", "sBIT", "bKGD", "pHYs", "cICP",
] as const;

/** The one name a kept PNG colour profile (`iCCP`) carries; its authored name is free text and goes. */
export const THREAD_ASSET_ICC_NAME = "ICC Profile";

/** JPEG markers whose segments are dropped: APP1 (EXIF, XMP), APP3 to APP13 (IPTC among them), APP15 and comments. */
export const THREAD_ASSET_JPEG_DROPPED_MARKERS = [0xe1, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xeb, 0xec, 0xed, 0xef, 0xfe] as const;

/** WebP chunks a clean file keeps; `EXIF` and `XMP ` are dropped and any other chunk is refused. */
export const THREAD_ASSET_WEBP_KEPT_CHUNKS = ["VP8X", "VP8 ", "VP8L", "ALPH", "ICCP"] as const;

/** GIF extension labels a clean file keeps: the graphic control extension alone. */
export const THREAD_ASSET_GIF_KEPT_EXTENSIONS = [0xf9] as const;

/** The result of cleaning one picture: its clean bytes, or why it is refused. */
export type ThreadAssetCleanResult =
  | { status: "clean"; bytes: Uint8Array; width: number; height: number }
  | { status: "refused"; reason: "invalid_image" | "image_dimensions" | "animated_image" | "unsupported_type" };

type Refusal = Extract<ThreadAssetCleanResult, { status: "refused" }>;
class Refused extends Error { constructor(readonly reason: Refusal["reason"]) { super(reason); } }
const fail = (reason: Refusal["reason"] = "invalid_image"): never => { throw new Refused(reason); };
function shape(width: number, height: number): void {
  if (width < 1 || height < 1 || width > THREAD_ASSET_MAX_EDGE || height > THREAD_ASSET_MAX_EDGE ||
      width * height > THREAD_ASSET_MAX_PIXELS) fail("image_dimensions");
}
function join(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_ANIMATION = new Set(["acTL", "fcTL", "fdAT"]);
const PNG_KEPT = new Set<string>(THREAD_ASSET_PNG_KEPT_CHUNKS);
let crcTable: Uint32Array | undefined;
function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const u32be = (b: Uint8Array, at: number): number => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;
const u32le = (b: Uint8Array, at: number): number => ((b[at + 3] << 24) | (b[at + 2] << 16) | (b[at + 1] << 8) | b[at]) >>> 0;
const u16be = (b: Uint8Array, at: number): number => (b[at] << 8) | b[at + 1];
const u16le = (b: Uint8Array, at: number): number => b[at] | (b[at + 1] << 8);
function pngChunk(kind: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = kind.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function png(body: Uint8Array): ThreadAssetCleanResult {
  if (body.length < 8 || PNG_SIGNATURE.some((b, i) => body[i] !== b)) fail();
  const out: Uint8Array[] = [body.subarray(0, 8)];
  let at = 8, width = 0, height = 0, header = false;
  while (at + 12 <= body.length) {
    const size = u32be(body, at);
    const end = at + 12 + size;
    if (end > body.length) fail();
    const kind = String.fromCharCode(...body.subarray(at + 4, at + 8));
    const data = body.subarray(at + 8, end - 4);
    if (crc32(body.subarray(at + 4, end - 4)) !== u32be(body, end - 4)) fail();
    if (!header && kind !== "IHDR") fail();
    if (kind === "IHDR") {
      if (header || size !== 13) fail();
      width = u32be(data, 0); height = u32be(data, 4);
      shape(width, height);
      header = true;
    }
    if (PNG_ANIMATION.has(kind)) fail("animated_image");
    if (kind === "iCCP") {
      // A Latin-1 name of 1 to 79 bytes, a NUL, compression method 0, then the profile. Only the name changes.
      const nul = data.indexOf(0);
      if (nul < 1 || nul > 79 || data[nul + 1] !== 0) fail();
      const name = new TextEncoder().encode(THREAD_ASSET_ICC_NAME);
      out.push(pngChunk("iCCP", join([name, data.subarray(nul)])));
    } else if (PNG_KEPT.has(kind)) out.push(body.subarray(at, end));
    else if ((body[at + 4] & 0x20) === 0) fail(); // an unknown critical chunk is never reinterpreted
    if (kind === "IEND") {
      if (size !== 0) fail();
      return { status: "clean", bytes: join(out), width, height };
    }
    at = end;
  }
  return fail();
}

const JPEG_FRAMES = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
const JPEG_DROPPED = new Set<number>(THREAD_ASSET_JPEG_DROPPED_MARKERS);

function jpeg(body: Uint8Array): ThreadAssetCleanResult {
  if (body[0] !== 0xff || body[1] !== 0xd8) fail();
  const out: Uint8Array[] = [body.subarray(0, 2)];
  let at = 2, framed = false, scanned = false, width = 0, height = 0;
  while (at + 2 <= body.length) {
    const start = at;
    if (body[at] !== 0xff) fail();
    while (at + 1 < body.length && body[at + 1] === 0xff) at++; // fill bytes, kept with their segment
    if (at + 2 > body.length) fail();
    const marker = body[at + 1];
    if (marker === 0xd9) {
      if (!framed || !scanned) fail();
      out.push(body.subarray(start, at + 2));
      return { status: "clean", bytes: join(out), width, height };
    }
    if (marker === 0 || marker === 0xd8 || at + 4 > body.length) fail();
    const size = u16be(body, at + 2);
    const end = at + 2 + size;
    if (size < 2 || end > body.length) fail();
    if (JPEG_FRAMES.has(marker)) {
      if (framed || size < 8) fail();
      height = u16be(body, at + 5); width = u16be(body, at + 7);
      shape(width, height);
      framed = true;
    }
    if (!JPEG_DROPPED.has(marker)) out.push(body.subarray(start, end));
    at = end;
    if (marker !== 0xda) continue;
    scanned = true;
    // Entropy-coded data runs to the next marker that is neither a stuffed 00 nor a restart; that
    // marker is read as a segment too, so nothing written after a scan escapes the rule.
    const scan = at;
    for (;;) {
      const hit = body.indexOf(0xff, at);
      if (hit < 0 || hit + 1 >= body.length) fail();
      let next = hit + 1;
      while (next < body.length && body[next] === 0xff) next++;
      if (next === body.length) fail();
      if (body[next] === 0 || (body[next] >= 0xd0 && body[next] <= 0xd7)) { at = next + 1; continue; }
      out.push(body.subarray(scan, hit));
      at = hit;
      break;
    }
  }
  return fail();
}

const WEBP_KEPT = new Set<string>(THREAD_ASSET_WEBP_KEPT_CHUNKS);
const ascii = (b: Uint8Array, from: number, to: number): string => String.fromCharCode(...b.subarray(from, to));

function webp(body: Uint8Array): ThreadAssetCleanResult {
  if (body.length < 12 || ascii(body, 0, 4) !== "RIFF" || ascii(body, 8, 12) !== "WEBP" || u32le(body, 4) + 8 !== body.length) fail();
  const out: Uint8Array[] = [];
  let at = 12, framed = false, width = 0, height = 0;
  while (at + 8 <= body.length) {
    const kind = ascii(body, at, at + 4), size = u32le(body, at + 4);
    const end = at + 8 + size + (size % 2);
    if (end > body.length) fail();
    const data = body.subarray(at + 8, at + 8 + size);
    const chunk = body.slice(at, end);
    if (kind === "ANIM" || kind === "ANMF") fail("animated_image");
    if (kind === "VP8X") {
      if (size !== 10) fail();
      if (data[0] & 0x02) fail("animated_image");
      shape(1 + (data[4] | (data[5] << 8) | (data[6] << 16)), 1 + (data[7] | (data[8] << 8) | (data[9] << 16)));
      chunk[8] &= ~0x0c; // the EXIF and XMP flags go; alpha and the colour profile stay
    } else if (kind === "VP8 ") {
      if (size < 10 || data[3] !== 0x9d || data[4] !== 0x01 || data[5] !== 0x2a || framed) fail();
      width = u16le(data, 6) & 0x3fff; height = u16le(data, 8) & 0x3fff;
      shape(width, height);
      framed = true;
    } else if (kind === "VP8L") {
      if (size < 5 || data[0] !== 0x2f || framed) fail();
      const bits = u32le(data, 1);
      width = (bits & 0x3fff) + 1; height = ((bits >>> 14) & 0x3fff) + 1;
      shape(width, height);
      framed = true;
    }
    if (kind !== "EXIF" && kind !== "XMP ") {
      if (!WEBP_KEPT.has(kind)) fail();
      out.push(chunk);
    }
    at = end;
  }
  if (at !== body.length || !framed) fail();
  const chunks = join(out);
  const head = new Uint8Array(12);
  head.set([0x52, 0x49, 0x46, 0x46], 0);
  new DataView(head.buffer).setUint32(4, chunks.length + 4, true);
  head.set([0x57, 0x45, 0x42, 0x50], 8);
  return { status: "clean", bytes: join([head, chunks]), width, height };
}

function gif(body: Uint8Array): ThreadAssetCleanResult {
  const version = ascii(body, 0, 6);
  if (body.length < 13 || (version !== "GIF87a" && version !== "GIF89a")) fail();
  const width = u16le(body, 6), height = u16le(body, 8);
  shape(width, height);
  const table = (packed: number) => (packed & 0x80 ? 3 * 2 ** ((packed & 7) + 1) : 0);
  const blocks = (from: number): number => {
    while (from < body.length) {
      const size = body[from++];
      if (!size) return from;
      from += size;
    }
    return fail();
  };
  let at = 13 + table(body[10]), frames = 0;
  if (at > body.length) fail();
  const out: Uint8Array[] = [body.subarray(0, at)];
  while (at < body.length) {
    const kind = body[at];
    let end: number;
    if (kind === 0x3b) {
      if (frames !== 1) fail();
      out.push(body.subarray(at, at + 1));
      return { status: "clean", bytes: join(out), width, height };
    } else if (kind === 0x21 && at + 2 < body.length) {
      end = blocks(at + 2);
      // Only the graphic control extension stays: comments, plain text and application extensions go.
      if ((THREAD_ASSET_GIF_KEPT_EXTENSIONS as readonly number[]).includes(body[at + 1])) out.push(body.subarray(at, end));
    } else if (kind === 0x2c && at + 11 <= body.length) {
      if (++frames > 1) fail("animated_image");
      const left = u16le(body, at + 1), top = u16le(body, at + 3), w = u16le(body, at + 5), h = u16le(body, at + 7);
      shape(w, h);
      if (left + w > width || top + h > height) fail();
      end = blocks(at + 11 + table(body[at + 9]));
      out.push(body.subarray(at, end));
    } else return fail();
    at = end;
  }
  return fail();
}

const CLEANERS: Record<string, (body: Uint8Array) => ThreadAssetCleanResult> = {
  "image/png": png, "image/jpeg": jpeg, "image/webp": webp, "image/gif": gif,
};

/**
 * Clean a picture's bytes by the one rule the service and every client share, so a file's hash is the
 * same wherever it was cleaned. Only metadata goes, losslessly, and the picture's bytes stay as they are:
 * a clean file comes back byte for byte, and cleaning twice changes nothing.
 * - **PNG:** walk the chunks; every CRC must hold; `IHDR` first, once, 13 bytes; keep
 *   {@link THREAD_ASSET_PNG_KEPT_CHUNKS} byte for byte, with `iCCP` renamed to {@link THREAD_ASSET_ICC_NAME};
 *   drop every other ancillary chunk; refuse an unknown critical chunk and animation; end at an empty
 *   `IEND` and drop what follows.
 * - **JPEG:** drop the segments of {@link THREAD_ASSET_JPEG_DROPPED_MARKERS}, also between progressive
 *   scans; keep the rest, one frame; end at `EOI` and drop what follows.
 * - **WebP:** drop `EXIF` and `XMP ` and clear their `VP8X` flags; keep {@link THREAD_ASSET_WEBP_KEPT_CHUNKS};
 *   refuse any other chunk and animation; write the RIFF size again.
 * - **GIF:** keep the header, the screen and its colour table, the one image and the graphic control
 *   extension; drop comment, plain-text and application extensions; refuse a second image; end at the
 *   trailer and drop what follows.
 * Every picture stays within the edge and pixel limits. Decoding the pixels, and turning a picture
 * upright from its orientation, are a host's steps beyond this rule; a turned picture is new bytes.
 * The input is never changed.
 */
export function cleanThreadAssetImage(mediaType: string, body: Uint8Array): ThreadAssetCleanResult {
  const cleaner = CLEANERS[mediaType];
  if (!cleaner) return { status: "refused", reason: "unsupported_type" };
  try {
    return cleaner(body);
  } catch (error) {
    if (error instanceof Refused) return { status: "refused", reason: error.reason };
    throw error;
  }
}

/** {@link cleanThreadAssetImage} for a PNG. */
export function cleanThreadAssetPng(body: Uint8Array): ThreadAssetCleanResult {
  return cleanThreadAssetImage("image/png", body);
}
