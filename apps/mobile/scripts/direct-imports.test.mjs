import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

/*
 * The web export takes every name of AMPM's packages from the file it is written in (metro/direct-imports.js, D-351).
 * One import left on a package's index would put the whole package into everybody's first visit again.
 */

const require = createRequire(import.meta.url);
const { transformSync } = require("@babel/core");

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const PLUGIN = join(APP, "metro/direct-imports.js");

function rewritten(source, filename = "page.tsx") {
  const { code } = transformSync(source, {
    filename,
    babelrc: false,
    configFile: false,
    parserOpts: {
      plugins: ["typescript", "importAttributes", ...(/x$/.test(filename) ? ["jsx"] : [])],
    },
    plugins: [PLUGIN],
  });
  return code.replaceAll(join(APP, "../../packages"), "packages");
}

const sourcesIn = (folder) =>
  readdirSync(join(APP, folder), { recursive: true, encoding: "utf8" })
    .filter(
      (file) => /\.tsx?$/.test(file) && !/\.(test|stories|d)\.|test-utils|fixtures/.test(file),
    )
    .map((file) => join(APP, folder, file));

describe("an import of AMPM's packages in the web export", () => {
  it("comes from the file that holds the name, under the name the page uses", () => {
    const page = rewritten(`import { Button as Press, useDelayed } from "@ampm/ui";`);
    assert.match(
      page,
      /import \{ Button as Press \} from "packages\/ui\/src\/components\/button\/button"/,
    );
    assert.match(page, /import \{ useDelayed \} from "packages\/ui\/src\/hooks\/use-delayed"/);
  });

  it("leaves a type on the index, where it is dropped, and takes a schema of the same name", () => {
    const types = rewritten(`import { type MeResponse, formatDay } from "@ampm/core";`);
    assert.match(types, /import type \{ (type )?MeResponse \} from "@ampm\/core"/);
    assert.match(types, /import \{ formatDay \} from "packages\/core\/src\//);
    assert.match(
      rewritten(`import { serviceKey } from "@ampm/core";`),
      /\{ serviceKey \} from "packages/,
    );
  });

  it("is passed on by a file that passes it on", () => {
    const page = rewritten(`export { ratePercentLabel as percentLabel } from "@ampm/core";`);
    assert.match(
      page,
      /export \{ ratePercentLabel as percentLabel \} from "packages\/core\/src\/labels"/,
    );
  });
});

describe("the names of AMPM's packages", () => {
  it("stop the build when one is nowhere, or for a package taken whole", () => {
    assert.throws(() => rewritten(`import { Buton } from "@ampm/ui";`), /@ampm\/ui has no "Buton"/);
    assert.throws(() => rewritten(`import * as ui from "@ampm/ui";`), /by name/);
  });

  it("are found for every file of the app and of the packages that use each other", () => {
    const files = [
      "src",
      "../../packages/ui/src",
      "../../packages/api-client/src",
      "../../packages/policy/src",
    ];
    const sources = files
      .flatMap(sourcesIn)
      .map((file) => ({ file, source: readFileSync(file, "utf8") }));
    const using = sources.filter(({ source }) => source.includes('from "@ampm/'));
    assert.ok(using.length > 900, `${using.length} files`);
    const left = using.filter(({ file, source }) =>
      /^(import|export) (?!type)[^;]*from "@ampm\/(api-client|core|policy|tokens|ui)"/m.test(
        rewritten(source, file),
      ),
    );
    assert.deepEqual(
      left.map(({ file }) => file),
      [],
    );
  });
});
