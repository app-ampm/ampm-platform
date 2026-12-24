import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

/*
 * Which screens a browser fetches when (D-349). A route file that names a screen itself puts it, and all it needs, in
 * everybody's first visit; one that takes it from its side's area leaves it to the people who open it.
 */

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../src");
const routes = readdirSync(join(SRC, "app"), { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".tsx"))
  .map((file) => ({ file, source: readFileSync(join(SRC, "app", file), "utf8") }));

/** Drawn before anybody has signed in, or by both sides. */
const EVERYBODYS =
  /^(_layout|\+not-found|index|sign-in|activate|forgot-password|reset-password|account\/.*)\.tsx$/;
/** Development only (D-247). */
const TRIALS = /^(gallery|field-notes)\.tsx$/;
const isClients = ({ file }) => /^(portal|hotels)\//.test(file);

const theirs = routes.filter(({ file }) => !EVERYBODYS.test(file) && !TRIALS.test(file));
const opened = ({ source }, side) =>
  [...source.matchAll(new RegExp(`\\b${side}Screen\\("(\\w+)"\\)`, "g"))].map(([, name]) => name);
const held = (side) =>
  [
    ...readFileSync(join(SRC, `areas/${side}-screens.ts`), "utf8").matchAll(/export \{([^}]*)\}/g),
  ].flatMap(([, names]) =>
    names
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean),
  );

describe("the screens a browser fetches by themselves", () => {
  it("are taken by every route of the team and of the clients from their own side", () => {
    assert.ok(theirs.length > 100);
    const wrong = theirs.filter((route) => {
      const [side, other] = isClients(route) ? ["client", "team"] : ["team", "client"];
      return opened(route, side).length === 0 || opened(route, other).length > 0;
    });
    assert.deepEqual(
      wrong.map(({ file }) => file),
      [],
    );
  });

  it("are named by no route file directly", () => {
    const component = /import \{[^}]*\b[A-Z][a-z]\w*[^}]*\} from "@\/features\//;
    const direct = theirs.filter(({ source }) => component.test(source));
    assert.deepEqual(
      direct.map(({ file }) => file),
      [],
    );
  });

  for (const side of ["team", "client"]) {
    it(`are each opened by a route: the ${side}'s`, () => {
      const own = theirs.filter((route) => isClients(route) === (side === "client"));
      const used = new Set(own.flatMap((route) => opened(route, side)));
      assert.deepEqual(held(side).sort(), [...used].sort());
    });
  }
});
