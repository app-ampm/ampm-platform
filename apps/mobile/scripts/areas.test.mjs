import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { sectionAt } from "../src/areas/address-sections.ts";
import { CLIENT_SECTIONS } from "../src/areas/client-sections.ts";
import { TEAM_SECTIONS } from "../src/areas/team-sections.ts";

/*
 * Which screens a browser fetches when (D-349, D-351). A route file that names a screen itself puts it, and all it needs, in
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
const SECTIONS = { team: TEAM_SECTIONS, client: CLIENT_SECTIONS };
const sectionFile = (side, section) =>
  readFileSync(join(SRC, `areas/${side}/${section}.ts`), "utf8");
/** The screens one of a side's files holds. */
const held = (side, section) =>
  [...sectionFile(side, section).matchAll(/export \{([^}]*)\}/g)].flatMap(([, names]) =>
    names
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean),
  );
/** A route file as an address: "leads/[id]/index.tsx" is "/leads/id". */
const addressOf = (file) => `/${file.replace(/(\/?index)?\.tsx$/, "").replace(/\[(\w+)\]/g, "$1")}`;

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
});

describe("the sections of a side", () => {
  for (const [side, sections] of Object.entries(SECTIONS)) {
    const files = [...new Set(Object.values(sections))];

    it(`are each opened by a route: the ${side}'s`, () => {
      const own = theirs.filter((route) => isClients(route) === (side === "client"));
      const used = new Set(own.flatMap((route) => opened(route, side)));
      assert.deepEqual(Object.keys(sections).sort(), [...used].sort());
    });

    it(`are in the file the list says: the ${side}'s`, () => {
      const found = files.flatMap((section) => held(side, section).map((name) => [name, section]));
      assert.deepEqual(Object.fromEntries(found), { ...sections });
      const all = readFileSync(join(SRC, `areas/${side}-screens.ts`), "utf8");
      for (const section of files) assert.ok(all.includes(`"./${side}/${section}"`), section);
    });

    it(`share what is on every page through one file: the ${side}'s`, () => {
      assert.match(sectionFile(side, "base"), /export \* from "\.\/home"/);
      for (const section of files.filter((name) => name !== "home")) {
        assert.match(sectionFile(side, section), /^import "\.\/base";$/m, section);
      }
    });
  }
});

describe("the screens at an address", () => {
  it("are asked for by their address, before the page asks itself", () => {
    const wrong = theirs.flatMap((route) => {
      const side = isClients(route) ? "client" : "team";
      const ahead = sectionAt(addressOf(route.file));
      const [screen] = opened(route, side);
      const isRight =
        ahead?.section === SECTIONS[side][screen] && (ahead.side === "client") === isClients(route);
      return isRight
        ? []
        : [`${addressOf(route.file)}: ${SECTIONS[side][screen]}, not ${ahead?.section}`];
    });
    assert.deepEqual(wrong, []);
  });

  it("are not asked for by a page of neither side", () => {
    for (const address of ["/", "/sign-in", "/account", "/account/notifications", "/homestead"]) {
      assert.equal(sectionAt(address), undefined, address);
    }
  });
});
