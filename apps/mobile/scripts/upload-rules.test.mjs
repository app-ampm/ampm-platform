// node --test apps/mobile/scripts/upload-rules.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { fromRoot, PHOTOGRAPHS, RULES, rulesOfGit, written } from "./upload-rules.mjs";

test("a phone build is given nothing that git leaves out, but for the photographs", () => {
  assert.equal(
    readFileSync(RULES, "utf8"),
    written(),
    "A .gitignore changed: run `node apps/mobile/scripts/upload-rules.mjs` and commit .easignore",
  );
  for (const secret of [".env", ".env.*", "vault/", "*.key", "/FactSheets_hotels/"])
    assert.ok(rulesOfGit().includes(secret), secret);
});

test("the photographs are the only rule that is left out", () => {
  const root = readFileSync(new URL("../../../.gitignore", import.meta.url), "utf8").split("\n");
  for (const photographs of PHOTOGRAPHS) {
    assert.ok(root.includes(photographs), photographs);
    assert.ok(!rulesOfGit().includes(photographs), photographs);
  }
});

test("a folder's own rule says the same from the root", () => {
  assert.equal(fromRoot("*.jks", "apps/mobile"), "/apps/mobile/**/*.jks");
  assert.equal(fromRoot("dist/", "apps/mobile"), "/apps/mobile/**/dist/");
  assert.equal(fromRoot("/ios", "apps/mobile"), "/apps/mobile/ios");
  assert.equal(fromRoot(".yarn/*", "apps/web"), "/apps/web/.yarn/*");
  assert.equal(fromRoot("!.yarn/patches", "apps/web"), "!/apps/web/.yarn/patches");
  assert.equal(fromRoot("vault/", ""), "vault/");
});
