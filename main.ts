// The World in One Day — Sunday 6 December 2026.
// A one-page newspaper front page summing up the world's news of
// Sunday 6 December 2026: 30 stories across 6 continents, all dated
// 6 Dec, with a numbers strip, a local-time timeline, 3 lead panels,
// 10 pictured panels, a world map with numbered pins, a briefs list,
// per-story source labels with OFFICIAL / CONFIRMED / REPORTED /
// CLAIM status, and a DATE CHECK footer naming what was left out.
// The page was laid out in HTML by the agent that built this entry
// and rendered to entry.png in a headless browser; the drawings are
// illustrations, not photos. This program copies that image to
// /output/entry.png and names any gate limit the picture is past,
// so a local run shows it before you submit. After copying it
// verifies the copy: the bytes copied match the source byte for byte
// (same length and sha256), and the run reports the picture's size
// and dimensions. Node 22, standard library only.
//
// Local test:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, copyFileSync, fstatSync, openSync, readFileSync, readSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const picture = new URL("./entry.png", import.meta.url);
const copied = join(outDir, "entry.png");

copyFileSync(picture, copied);

// Verify the copy: same bytes as the source, then report its size.
const sourceBytes = readFileSync(picture);
const copiedBytes = readFileSync(copied);
const digest = (b: Buffer): string => createHash("sha256").update(b).digest("hex");
if (sourceBytes.length !== copiedBytes.length || digest(sourceBytes) !== digest(copiedBytes)) {
  console.error("main.ts: the copied entry.png does not match the source, refusing to report it as done");
  process.exit(1);
}
const size = pngSize(sourceBytes.subarray(0, 24));
console.error(`main.ts: copied entry.png (${sourceBytes.length} bytes, ${size === null ? "not a PNG" : `${size.width}x${size.height}`}, sha256 ${digest(sourceBytes).slice(0, 12)}…)`);

for (const line of pictureLimits(picture)) console.error(line);

// The gate's limits: at most 1 MiB and 1024 by 1024 pixels. A picture
// past them is refused by the gate, not by this program, which copies
// it either way; the lines below name each limit it is past.
function pictureLimits(file: URL): string[] {
  const fd = openSync(file, "r");
  let bytes = 0;
  let head = Buffer.alloc(0);
  try {
    bytes = fstatSync(fd).size;
    head = Buffer.alloc(Math.min(bytes, 24));
    head = head.subarray(0, readSync(fd, head, 0, head.length, 0));
  } finally {
    closeSync(fd);
  }
  const found: string[] = [];
  if (bytes > 1048576) found.push(`picture cap: entry.png is ${bytes} bytes (max 1048576)`);
  const size = pngSize(head);
  if (size === null) {
    found.push("picture: entry.png is not a PNG whose size can be read");
  } else if (size.width > 1024 || size.height > 1024) {
    found.push(`picture cap: entry.png is ${size.width}x${size.height} pixels (max 1024x1024)`);
  }
  if (found.length === 0) return [];
  return [`main.ts: copied entry.png (${bytes} bytes), but the gate refuses it:`, ...found.map((l) => `  ${l}`)];
}

// A PNG's width and height from its IHDR chunk, or null when the
// first bytes are not a PNG signature followed by IHDR.
function pngSize(b: Uint8Array): { width: number; height: number } | null {
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length < 24 || !magic.every((v, i) => b[i] === v)) return null;
  if (String.fromCharCode(...b.subarray(12, 16)) !== "IHDR") return null;
  const u32 = (at: number): number =>
    ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  return { width: u32(16), height: u32(20) };
}
