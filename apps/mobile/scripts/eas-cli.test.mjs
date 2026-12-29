// node --test apps/mobile/scripts/eas-cli.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { placeOf, withoutKeys } from "./eas-cli.mjs";

const read = (name) =>
  JSON.parse(readFileSync(new URL(`eas-cli/${name}`, import.meta.url), "utf8"));

test("one exact version is asked for, and the lockfile holds it", () => {
  const wanted = read("package.json").dependencies["eas-cli"];
  assert.match(wanted, /^\d+\.\d+\.\d+$/);
  assert.equal(read("package-lock.json").packages["node_modules/eas-cli"].version, wanted);
});

test("every package comes from npm’s own registry, with the sum of what is in it", () => {
  const packages = Object.entries(read("package-lock.json").packages).filter(([path]) => path);
  assert.ok(packages.length > 100);
  for (const [path, { resolved, integrity }] of packages) {
    assert.ok(resolved?.startsWith("https://registry.npmjs.org/"), path);
    assert.match(integrity ?? "", /^sha512-/, path);
  }
});

test("it is installed outside the repository, and again when the lockfile changes", () => {
  assert.match(
    placeOf("/home/somebody"),
    /^\/home\/somebody\/\.cache\/ampm\/eas-cli-[0-9a-f]{16}$/,
  );
});

test("the installation never sees the key of Expo", () => {
  const env = { PATH: "/bin", EXPO_TOKEN: "synthetic", EXPO_ACCESS_TOKEN: "synthetic" };
  assert.deepEqual(withoutKeys(env), { PATH: "/bin" });
});
