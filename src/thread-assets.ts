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
 * Every other ancillary chunk is dropped (text, `eXIf`, `tIME`, `iDOT`, `cICP`, `sPLT` among them).
 */
export const THREAD_ASSET_PNG_KEPT_CHUNKS = [
  "IHDR", "PLTE", "IDAT", "IEND", "tRNS", "cHRM", "gAMA", "iCCP", "sRGB", "sBIT", "bKGD", "pHYs",
] as const;

/** The result of cleaning one PNG: its clean bytes, or why it is refused. */
export type ThreadAssetCleanResult =
  | { status: "clean"; bytes: Uint8Array; width: number; height: number }
  | { status: "refused"; reason: "invalid_image" | "image_dimensions" | "animated_image" };

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const PNG_ANIMATION = new Set(["acTL", "fcTL", "fdAT"]);
const PNG_KEPT = new Set<string>(THREAD_ASSET_PNG_KEPT_CHUNKS);
let crcTable: Uint32Array | undefined;
function crc32(bytes: Uint8Array, from: number, to: number): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (let i = from; i < to; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const u32 = (b: Uint8Array, at: number): number => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;

/**
 * Clean a PNG by the one rule the service and every client share, so a file's hash is the same
 * wherever it was cleaned. Walk the chunks after the signature: every CRC must hold; `IHDR` comes
 * first, once, 13 bytes, its size within the limits; an animation chunk refuses `animated_image`; an
 * unknown critical chunk (first letter upper case) refuses `invalid_image`; `IEND` is empty and ends
 * the file, and anything after it is dropped. The kept chunks stay byte for byte in their order; every
 * other ancillary chunk is dropped. A file that is already clean comes back byte for byte, and
 * cleaning twice gives the same bytes. Decoding the pixels, and turning a picture upright from its
 * `eXIf` orientation, are a host's steps beyond this rule.
 */
export function cleanThreadAssetPng(body: Uint8Array): ThreadAssetCleanResult {
  const refuse = (reason: "invalid_image" | "image_dimensions" | "animated_image"): ThreadAssetCleanResult => ({ status: "refused", reason });
  if (body.length < 8 || PNG_SIGNATURE.some((b, i) => body[i] !== b)) return refuse("invalid_image");
  const kept: [number, number][] = [[0, 8]];
  let at = 8, width = 0, height = 0, header = false;
  while (at + 12 <= body.length) {
    const size = u32(body, at);
    const end = at + 12 + size;
    if (end > body.length) return refuse("invalid_image");
    const kind = String.fromCharCode(body[at + 4], body[at + 5], body[at + 6], body[at + 7]);
    if (crc32(body, at + 4, end - 4) !== u32(body, end - 4)) return refuse("invalid_image");
    if (!header && kind !== "IHDR") return refuse("invalid_image");
    if (kind === "IHDR") {
      if (header || size !== 13) return refuse("invalid_image");
      width = u32(body, at + 8);
      height = u32(body, at + 12);
      if (width < 1 || height < 1 || width > THREAD_ASSET_MAX_EDGE || height > THREAD_ASSET_MAX_EDGE ||
          width * height > THREAD_ASSET_MAX_PIXELS) return refuse("image_dimensions");
      header = true;
    }
    if (PNG_ANIMATION.has(kind)) return refuse("animated_image");
    if (PNG_KEPT.has(kind)) kept.push([at, end]);
    else if ((body[at + 4] & 0x20) === 0) return refuse("invalid_image");
    if (kind === "IEND") {
      if (size !== 0) return refuse("invalid_image");
      const length = kept.reduce((n, [from, to]) => n + to - from, 0);
      const bytes = new Uint8Array(length);
      let o = 0;
      for (const [from, to] of kept) { bytes.set(body.subarray(from, to), o); o += to - from; }
      return { status: "clean", bytes, width, height };
    }
    at = end;
  }
  return refuse("invalid_image");
}
