import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

/*
 * What a browser downloads of the portal, compressed (D-468). `start-file.test.mjs` says which of AMPM's own files are in
 * the first one; this weighs what was built, so a package that comes along with an import counts too.
 *
 *   node scripts/file-sizes.mjs dist   # after an export; ends with 1 and the files that are over
 */

/** The most a file may weigh, in KB, by the start of its name. Raise one only for something its visitors need. */
const MOST_KB = {
  /** Everybody's first file. */
  "index-": 575,
  /** The team's pages of one wedding, the largest part of the portal. */
  "weddings-": 310,
};
/** Any other part: one side's pages, or code that several of them share. */
const MOST_KB_OF_A_PART = 155;

/**
 * The files that are too heavy, each with its weight and its limit.
 *
 * @example
 * overweight("dist"); // ["index-4f45….js: 612 KB, at most 575"]
 */
export function overweight(dist) {
  const folder = join(dist, "_expo/static/js/web");
  const files = readdirSync(folder).filter((file) => file.endsWith(".js"));
  if (!files.some((file) => file.startsWith("index-"))) throw new Error(`No portal in ${dist}`);
  return files.flatMap((file) => {
    const kb = Math.round(gzipSync(readFileSync(join(folder, file))).length / 1024);
    const most =
      Object.entries(MOST_KB).find(([name]) => file.startsWith(name))?.[1] ?? MOST_KB_OF_A_PART;
    return kb > most ? [`${file}: ${kb} KB, at most ${most}`] : [];
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = join(dirname(fileURLToPath(import.meta.url)), "..");
  const heavy = overweight(resolve(app, process.argv[2] ?? "dist"));
  process.stdout.write(
    heavy.length ? `Too heavy:\n${heavy.join("\n")}\n` : "The portal is light\n",
  );
  process.exitCode = heavy.length ? 1 : 0;
}
