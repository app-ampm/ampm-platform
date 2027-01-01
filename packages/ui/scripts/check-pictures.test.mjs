import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { look, PICTURES, verdict } from "./check-pictures.mjs";
import { PLAIN_GROUND } from "./plain-grounds.mjs";

const folder = mkdtempSync(join(tmpdir(), "ampm-pictures-"));
writeFileSync(join(folder, "sample.jpg"), "a sample");
writeFileSync(join(folder, "own.jpg"), "AMPM's own");
writeFileSync(join(folder, "plain.jpg"), PLAIN_GROUND);
const SAMPLES = {
  "sample.jpg": createHash("sha256").update("a sample").digest("hex"),
  "own.jpg": createHash("sha256").update("the sample that stood here before").digest("hex"),
};

test("tells a sample from AMPM's own picture under the same name, and from a plain ground", () => {
  const all = ["sample.jpg", "own.jpg", "plain.jpg", "missing.jpg"];
  assert.deepEqual(look(folder, all, SAMPLES), {
    samples: ["sample.jpg"],
    plain: ["plain.jpg", "missing.jpg"],
  });
});

test("stops a build that would ship a sample, until AMPM has cleared them", () => {
  const found = { samples: ["sample.jpg"], plain: [] };
  assert.equal(verdict(found, false).mayGoOn, false);
  assert.match(verdict(found, false).lines.join(" "), /sample\.jpg/);
  assert.equal(verdict(found, true).mayGoOn, true);
});

test("lets plain grounds go out, and says so", () => {
  const { mayGoOn, lines } = verdict({ samples: [], plain: ["plain.jpg"] }, false);
  assert.equal(mayGoOn, true);
  assert.match(lines.join(" "), /plain\.jpg/);
});

test("knows every sample by its bytes, the pictures of the app with them", () => {
  const file = new URL("./sample-pictures.json", import.meta.url);
  const known = Object.keys(JSON.parse(readFileSync(file, "utf8")));
  assert.deepEqual(known.toSorted(), PICTURES.toSorted());
});

test("runs before both of the builds that customers get", () => {
  for (const build of ["infra/docker/web.Dockerfile", "deploy/export-portal.sh"]) {
    const text = readFileSync(new URL(`../../../${build}`, import.meta.url), "utf8");
    const check = text.indexOf("packages/ui/scripts/check-pictures.mjs");
    assert.ok(check > 0, `${build} doesn't check the pictures`);
    assert.ok(check < text.search(/pnpm --filter web build|expo export/), `${build}: too late`);
  }
});
