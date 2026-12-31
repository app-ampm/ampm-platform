import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import { overweight } from "./file-sizes.mjs";

/** So many KB that don't compress, as what is left of code after compressing. */
const kb = (count) => randomBytes(count * 1024);

describe("the weight of the portal's files", () => {
  let dist;
  const write = (file, content) =>
    writeFileSync(join(dist, "_expo/static/js/web", `${file}-0a1b.js`), content);

  beforeEach(() => {
    dist = mkdtempSync(join(tmpdir(), "portal-"));
    mkdirSync(join(dist, "_expo/static/js/web"), { recursive: true });
    write("index", kb(550));
    write("weddings", kb(290));
    write("office", kb(140));
  });
  afterEach(() => rmSync(dist, { recursive: true }));

  it("passes a portal of today's weight", () => assert.deepEqual(overweight(dist), []));

  it("names a first file and a part that grew too much", () => {
    write("index", kb(650));
    write("office", kb(170));
    const heavy = overweight(dist);
    assert.equal(heavy.length, 2);
    assert.match(heavy.join("\n"), /index-0a1b\.js: 65\d KB, at most 575/);
    assert.match(heavy.join("\n"), /office-0a1b\.js: 17\d KB, at most 155/);
  });

  it("fails where nothing was built", () => {
    rmSync(join(dist, "_expo/static/js/web/index-0a1b.js"));
    assert.throws(() => overweight(dist), /No portal/);
  });
});
