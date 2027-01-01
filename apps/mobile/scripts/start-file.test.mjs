import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

/*
 * What everybody downloads before the portal shows anything (D-351). On slow 4G every 200 KB of it is a second, and
 * one import in a route or in the layout is enough to bring back a whole side of the app. So this follows the
 * imports as the web export does and says which of AMPM's files are in the first one.
 */

const require = createRequire(import.meta.url);
const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = join(APP, "../..");
const { isOurPackage, placeOf } = require(join(APP, "metro/package-names.js"));

/**
 * AMPM's own source in the first file, in KB as written. Raise it only for something every visitor needs: the last 40 are
 * what every page does since D-462 to D-470 (a request that gives up, an app too old for the server, refreshing, the way
 * back after signing in, and the page read aloud or used from a keyboard) and the 20 after them the photograph and the
 * wordmark the sign-in page opens on (D-478).
 */
const MOST_KB = 835;

/** A browser's own edition of a file comes before the phones'. */
const ENDINGS = [".web.tsx", ".web.ts", ".tsx", ".ts", "/index.web.ts", "/index.tsx", "/index.ts"];
const fileAt = (path) => {
  const bare = path.replace(/\.js$/, "");
  return [path, ...ENDINGS.map((ending) => bare + ending)].find(
    (file) => existsSync(file) && statSync(file).isFile(),
  );
};

/** The files a file needs at once: what it imports, without its types and without what it fetches later. */
function importsOf(file) {
  const source = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const found = [...source.matchAll(/^(?:import|export)\s+(?!type\b)([^;"]*?)from\s+"([^"]+)"/gm)];
  const bare = [...source.matchAll(/^import\s+"([^"]+)"/gm)].map(([, from]) => ["", from]);
  return [...found.map(([, names, from]) => [names, from]), ...bare].flatMap(([names, from]) => {
    if (isOurPackage(from)) {
      const values = names
        .replace(/[{}]/g, "")
        .split(",")
        .map((name) => name.trim());
      return values
        .filter((name) => name && !name.startsWith("type "))
        .flatMap((name) => fileAt(placeOf(from, name.split(" as ")[0])?.path ?? "") ?? []);
    }
    const path = from.startsWith("@/")
      ? join(APP, "src", from.slice(2))
      : join(dirname(file), from);
    return from.startsWith("@/") || from.startsWith(".") ? (fileAt(path) ?? []) : [];
  });
}

/** Every route is in the first file with the app's own entry; Expo's router knows a page only by its file. */
const routes = readdirSync(join(APP, "src/app"), { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => join(APP, "src/app", file));
const firsts = [join(APP, "index.ts"), ...routes];

describe("the first file of the portal", () => {
  /** Each file in it, and the one that brought it. */
  const broughtBy = new Map(firsts.map((file) => [file, "nothing"]));

  before(() => {
    const queue = [...firsts];
    for (let file = queue.pop(); file; file = queue.pop()) {
      for (const next of importsOf(file)) {
        if (broughtBy.has(next)) continue;
        broughtBy.set(next, relative(REPO, file));
        queue.push(next);
      }
    }
  });
  const within = (part) =>
    [...broughtBy]
      .map(([file, by]) => [relative(REPO, file), by])
      .filter(([file]) => file.startsWith(part))
      .map(([file, by]) => `${file}, brought by ${by}`);

  it("holds the pages somebody sees first", () => {
    assert.ok(within("apps/mobile/src/app/_layout.tsx").length === 1);
    assert.ok(within("packages/ui/src/components/button/button.tsx").length === 1);
    assert.ok(broughtBy.size > 200, `${broughtBy.size} files`);
  });

  it("holds no page or menu of the team's or the clients'", () => {
    assert.deepEqual(within("apps/mobile/src/areas/team/"), []);
    assert.deepEqual(within("apps/mobile/src/areas/client/"), []);
    assert.deepEqual(within("apps/mobile/src/navigation/staff-menu"), []);
    assert.deepEqual(within("apps/mobile/src/navigation/client-menu"), []);
    // Nor the pop-up with the countries, which comes when somebody opens it.
    assert.deepEqual(within("packages/ui/src/components/sheet/sheet-frame"), []);
    for (const file of ["team-menu", "team-nav", "team-tab-bar", "pages-row"]) {
      assert.deepEqual(within(`apps/mobile/src/navigation/${file}`), []);
    }
  });

  it("holds no package whole, and not the table of who may do what", () => {
    for (const name of ["api-client", "core", "policy", "ui"]) {
      assert.deepEqual(within(`packages/${name}/src/index.ts`), []);
    }
    assert.deepEqual(within("packages/policy/src/generated/"), []);
  });

  it("stays as light as it was made", () => {
    const code = [...broughtBy.keys()].filter((file) => /\.tsx?$/.test(file)); // a picture is a file by itself
    const bytes = code.reduce((sum, file) => sum + statSync(file).size, 0);
    assert.ok(bytes / 1000 < MOST_KB, `${Math.round(bytes / 1000)} KB, at most ${MOST_KB}`);
  });
});
