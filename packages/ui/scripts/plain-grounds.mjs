import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** One pixel of `surface-inset` (packages/tokens/src/colors.ts), as a JPEG. */
const PLAIN = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAIBAQEBAQIBAQECAgICAgQDAgICAgUEBAMEBgUGBgYFBgYGBwkIBgcJBwYGCAsICQoKCgoKBggLDAsKDAkKCgr/2wBDAQICAgICAgUDAwUKBwYHCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgr/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAwT/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCU4Ccj/9k=",
  "base64",
);

/** The pixel's own bytes: what a build that must have the real pictures compares a file with. */
export const PLAIN_GROUND = PLAIN;

/** The names in a list written as `NAME = ["…", "…"]`, so that no script repeats a list the code reads. */
export function namesIn(file, list) {
  const written =
    new RegExp(`${list} = \\[([^\\]]*)\\]`).exec(readFileSync(file, "utf8"))?.[1] ?? "";
  const names = [...written.matchAll(/"([^"]+)"/g)].map(([, name]) => name);
  if (names.length === 0) throw new Error(`No pictures are named in ${file}`);
  return names;
}

/** Puts the plain pixel where a picture of `names` is missing from `folder`; never touches one that is there. */
export function fillMissing(folder, names) {
  mkdirSync(folder, { recursive: true });
  const missing = names.filter((name) => !existsSync(join(folder, `${name}.jpg`)));
  for (const name of missing) writeFileSync(join(folder, `${name}.jpg`), PLAIN);
  if (missing.length > 0)
    process.stdout.write(`pictures: a plain ground stands in for ${missing.join(", ")}\n`);
}
