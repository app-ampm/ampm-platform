import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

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

/** Whether `file` is a picture, and neither missing nor the plain pixel. */
export const isPicture = (file) => existsSync(file) && !readFileSync(file).equals(PLAIN);

/**
 * The same folder of the main checkout, which is where the pictures are kept: git leaves them out, so a worktree starts
 * without them. Nothing where there is no git (the images' builds).
 */
function keptIn(folder) {
  try {
    const question = ["rev-parse", "--path-format=absolute", "--git-common-dir", "--show-prefix"];
    const given = { cwd: folder, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] };
    const [shared, inside] = execFileSync("git", question, given).split("\n");
    return join(dirname(shared), inside);
  } catch {
    return null;
  }
}

/**
 * Brings the pictures of `names` that `folder` lacks from `from` (the main checkout unless a test says otherwise), and
 * puts the plain pixel where there is none either; never touches a picture that is there.
 */
export function fillMissing(folder, names, from) {
  mkdirSync(folder, { recursive: true });
  const kept = from ?? keptIn(folder);
  const missing = [];
  for (const name of names.map((each) => `${each}.jpg`)) {
    const file = join(folder, name);
    if (isPicture(file)) continue;
    if (kept && isPicture(join(kept, name))) copyFileSync(join(kept, name), file);
    else {
      writeFileSync(file, PLAIN);
      missing.push(name.slice(0, -".jpg".length));
    }
  }
  if (missing.length > 0)
    process.stdout.write(`pictures: a plain ground stands in for ${missing.join(", ")}\n`);
}
