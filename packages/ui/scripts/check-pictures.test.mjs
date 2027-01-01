import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { look, PICTURES, verdict } from "./check-pictures.mjs";
import { fillMissing, PLAIN_GROUND } from "./plain-grounds.mjs";

const folder = mkdtempSync(join(tmpdir(), "ampm-pictures-"));
writeFileSync(join(folder, "sample.jpg"), "a sample");
writeFileSync(join(folder, "own.jpg"), "AMPM's own");
writeFileSync(join(folder, "plain.jpg"), PLAIN_GROUND);
const SAMPLES = {
  "sample.jpg": createHash("sha256").update("a sample").digest("hex"),
  "own.jpg": createHash("sha256").update("the sample that stood here before").digest("hex"),
};

test("tells a sample from AMPM's own picture under the same name, and from a missing one", () => {
  const all = ["sample.jpg", "own.jpg", "plain.jpg", "missing.jpg"];
  assert.deepEqual(look(folder, all, SAMPLES), {
    samples: ["sample.jpg"],
    missing: ["plain.jpg", "missing.jpg"],
  });
});

test("lets the samples go live, and names them", () => {
  const { mayGoOn, lines } = verdict({ samples: ["sample.jpg"], missing: [] }, false);
  assert.equal(mayGoOn, true);
  assert.match(lines.join(" "), /sample\.jpg/);
});

test("stops a build that would go live without a picture, unless it was told to go on", () => {
  const found = { samples: [], missing: ["plain.jpg"] };
  assert.equal(verdict(found, false).mayGoOn, false);
  assert.match(verdict(found, false).lines.join(" "), /plain\.jpg/);
  assert.equal(verdict(found, true).mayGoOn, true);
  assert.match(verdict(found, true).lines.join(" "), /plain\.jpg/);
});

test("brings a picture from where they are kept, and never replaces one that is there", () => {
  const kept = mkdtempSync(join(tmpdir(), "ampm-kept-"));
  const here = mkdtempSync(join(tmpdir(), "ampm-worktree-"));
  for (const name of ["hero", "lake", "tree"])
    writeFileSync(join(kept, `${name}.jpg`), `kept ${name}`);
  writeFileSync(join(kept, "book.jpg"), PLAIN_GROUND);
  writeFileSync(join(here, "lake.jpg"), "its own");
  writeFileSync(join(here, "tree.jpg"), PLAIN_GROUND);
  fillMissing(here, ["hero", "lake", "tree", "book", "arches"], kept);
  const read = (name) => readFileSync(join(here, `${name}.jpg`));
  assert.equal(read("hero").toString(), "kept hero");
  assert.equal(read("lake").toString(), "its own");
  assert.equal(read("tree").toString(), "kept tree");
  assert.deepEqual(read("book"), PLAIN_GROUND);
  assert.deepEqual(read("arches"), PLAIN_GROUND);
});

test("a worktree finds them in the main checkout by itself", () => {
  const main = mkdtempSync(join(tmpdir(), "ampm-main-"));
  const git = (...given) =>
    execFileSync("git", [
      "-C",
      main,
      "-c",
      "user.name=t",
      "-c",
      "user.email=t@example.com",
      ...given,
    ]);
  git("init", "--quiet");
  git("commit", "--quiet", "--allow-empty", "-m", "start");
  git("worktree", "add", "--quiet", "--detach", join(main, "trees/one"));
  mkdirSync(join(main, "photos"));
  writeFileSync(join(main, "photos/hero.jpg"), "kept hero");
  fillMissing(join(main, "trees/one/photos"), ["hero"]);
  assert.equal(readFileSync(join(main, "trees/one/photos/hero.jpg"), "utf8"), "kept hero");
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
