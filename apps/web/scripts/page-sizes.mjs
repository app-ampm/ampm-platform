import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

/*
 * The scripts a browser downloads to open each page of the website, compressed (D-468). Weighed from what `next build`
 * left, so that one import in the frame of every page can't bring AMPM's whole set of rules back unseen.
 *
 *   node scripts/page-sizes.mjs   # after a build; ends with 1 and the pages that are over
 */

/** The most a page may weigh, in KB, by the start of its route. Next itself is 150 of each. */
const MOST_KB = [
  ["/(site)/contact", 250],
  ["/(site)/access-help", 250],
  ["/hotel-form", 330],
  ["/rsvp", 300],
];
/** A page that is only read. */
const MOST_KB_TO_READ = 180;

const MANIFEST = "_client-reference-manifest.js";

/** Each page with its scripts, from the lists Next writes beside it: `globalThis.… = …; globalThis.…["/page"] = {…};` */
function scriptsOf(next, file) {
  const source = readFileSync(join(next, "server/app", file), "utf8");
  const [, page, json] = /__RSC_MANIFEST\["([^"]+)"\]\s*=\s*(\{[\s\S]*\})/.exec(source) ?? [];
  if (!page) throw new Error(`No list of scripts in ${file}`);
  return { page, scripts: Object.values(JSON.parse(json).entryJSFiles ?? {}).flat() };
}

/**
 * The pages that are too heavy, each with its weight and its limit.
 *
 * @example
 * overweight(".next"); // ["/(site)/about/page: 302 KB, at most 180"]
 */
export function overweight(next) {
  const { rootMainFiles } = JSON.parse(readFileSync(join(next, "build-manifest.json"), "utf8"));
  const weights = new Map();
  const weigh = (script) => {
    if (!weights.has(script))
      weights.set(script, gzipSync(readFileSync(join(next, script))).length);
    return weights.get(script);
  };
  const lists = readdirSync(join(next, "server/app"), { recursive: true, encoding: "utf8" });
  const pages = lists.filter((file) => file.endsWith(`page${MANIFEST}`));
  if (pages.length === 0) throw new Error(`No pages in ${next}`);
  return pages.flatMap((file) => {
    const { page, scripts } = scriptsOf(next, file);
    const bytes = [...new Set([...rootMainFiles, ...scripts])].reduce(
      (sum, s) => sum + weigh(s),
      0,
    );
    const kb = Math.round(bytes / 1024);
    const most = MOST_KB.find(([route]) => page.startsWith(route))?.[1] ?? MOST_KB_TO_READ;
    return kb > most ? [`${page}: ${kb} KB, at most ${most}`] : [];
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const heavy = overweight(join(dirname(fileURLToPath(import.meta.url)), "../.next"));
  process.stdout.write(
    heavy.length ? `Too heavy:\n${heavy.join("\n")}\n` : "The website is light\n",
  );
  process.exitCode = heavy.length ? 1 : 0;
}
