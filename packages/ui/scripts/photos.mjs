/*
 * The kit's photographs (assets/photos/) are files on the developer's computer, not in git: the repository is public and
 * the rights to the sample ones have not been checked. Every build names them, so a checkout without them gets a single
 * plain pixel for each that is missing, in the colour of an empty picture (`surface-inset`): the page keeps its shape
 * and nothing else changes. It never touches a photograph that is there. `pnpm install` runs it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const UI = join(dirname(fileURLToPath(import.meta.url)), "..");
const FOLDER = join(UI, "assets/photos");

/** One pixel of `surface-inset` (packages/tokens/src/colors.ts), as a JPEG. */
const PLAIN = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAIBAQEBAQIBAQECAgICAgQDAgICAgUEBAMEBgUGBgYFBgYGBwkIBgcJBwYGCAsICQoKCgoKBggLDAsKDAkKCgr/2wBDAQICAgICAgUDAwUKBwYHCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgr/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAwT/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCU4Ccj/9k=",
  "base64",
);

/** The names come from the one list the code reads, so a new photograph needs no line here. */
const list = readFileSync(join(UI, "src/lib/photos.ts"), "utf8");
const names = [...(/PHOTO_NAMES = \[([^\]]*)\]/.exec(list)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map(
  ([, name]) => name,
);
if (names.length === 0) throw new Error("No photographs are named in src/lib/photos.ts");

mkdirSync(FOLDER, { recursive: true });
const missing = names.filter((name) => !existsSync(join(FOLDER, `${name}.jpg`)));
for (const name of missing) writeFileSync(join(FOLDER, `${name}.jpg`), PLAIN);
if (missing.length > 0)
  process.stdout.write(`photos: a plain ground stands in for ${missing.join(", ")}\n`);
