/**
 * What Expo's servers are not given when they make a build. Expo leaves out what git leaves out, and with it the
 * photographs, which are kept out of the public repository alone (D-482). `/.easignore` takes git's rules over whole,
 * without the lines about the photographs: this writes it, and a test fails when the two no longer agree.
 *
 *   node apps/mobile/scripts/upload-rules.mjs
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));
export const RULES = join(ROOT, ".easignore");

/** The photographs: the only files that git leaves out and a build must have. */
export const PHOTOGRAPHS = ["/packages/ui/assets/photos/*.jpg", "/apps/web/assets/app/*.jpg"];

const HEAD = `# Written by apps/mobile/scripts/upload-rules.mjs from the .gitignore files: change those, then run it again.
# Everything git leaves out stays out of a phone build too, but for the photographs, which the app shows.
# Other sessions' checkouts, whose own rules Expo would not read:
/.claude/worktrees/`;

/** One line of the `.gitignore` in `folder` ("" for the root), as the root's own file would say it. */
export function fromRoot(line, folder) {
  if (folder === "") return line;
  const [, not, rule] = /^(!?)(.*)$/.exec(line);
  // A slash at the start or inside ties a rule to its folder; without one it holds at any depth.
  const isTied = rule.slice(0, -1).includes("/");
  return `${not}/${folder}/${isTied ? "" : "**/"}${rule.replace(/^\//, "")}`;
}

const isRule = (line) => line.trim() !== "" && !line.startsWith("#");

/** Every rule of the repository's `.gitignore` files but the photographs', the root's first. */
export function rulesOfGit() {
  const files = execFileSync("git", ["ls-files", "*.gitignore"], { cwd: ROOT, encoding: "utf8" });
  const inOrder = files
    .trim()
    .split("\n")
    .toSorted((a, b) => a.length - b.length);
  return inOrder.flatMap((file) => {
    const folder = dirname(file) === "." ? "" : dirname(file);
    const lines = readFileSync(join(ROOT, file), "utf8").split("\n").filter(isRule);
    return lines
      .map((line) => fromRoot(line, folder))
      .filter((rule) => !PHOTOGRAPHS.includes(rule));
  });
}

export const written = () => `${[HEAD, ...rulesOfGit()].join("\n")}\n`;

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(RULES, written());
}
