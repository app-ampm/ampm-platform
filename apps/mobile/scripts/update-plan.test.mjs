// node --test apps/mobile/scripts/update-plan.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  buildArguments,
  APPS,
  checkoutProblem,
  profileEnv,
  readArguments,
  splitPlatforms,
  updateArguments,
  updateEnv,
} from "./update-plan.mjs";

const readJson = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), "utf8"));
const easJson = readJson("eas.json");
const { expo } = readJson("app.json");

test("the command line names an app and says what changed", () => {
  const sent = { app: "preview", message: "Fix the date field", checkOnly: false };
  assert.deepEqual(readArguments(["preview", " Fix the date field "]), sent);
  assert.deepEqual(readArguments(["preview", "--check", "Fix the date field"]), {
    ...sent,
    checkOnly: true,
  });
  for (const wrong of [
    [],
    ["preview"],
    ["preview", " "],
    ["testflight", "x"],
    ["preview", "Fix", "the"],
  ]) {
    assert.throws(() => readArguments(wrong), /Use: pnpm/);
  }
  assert.throws(() => readArguments(["toString", "x"]), /Use: pnpm/);
});

test("every app that can get an update has builds listening to the channel of its name", () => {
  for (const app of Object.keys(APPS)) assert.equal(easJson.build[app].channel, app);
  assert.equal(
    easJson.build.testflight.extends,
    "preview",
    "TestFlight takes the preview app's updates",
  );
  assert.equal(easJson.build.testflight.channel, undefined);
  assert.equal(easJson.build.development.channel, undefined);
});

test("the app asks AMPM's own Expo project, and a build says itself which updates fit it", () => {
  assert.equal(expo.updates.url, `https://u.expo.dev/${expo.extra.eas.projectId}`);
  assert.deepEqual(expo.runtimeVersion, { policy: "fingerprint" });
});

test("an update is made with its build's settings and none of this machine's", () => {
  const machine = {
    PATH: "/bin",
    APP_VARIANT: "development",
    EXPO_PUBLIC_API_URL: "http://localhost:3900",
    EXPO_PUBLIC_DEV_ACCESS_TOKEN: "not-a-token",
  };
  for (const app of Object.keys(APPS)) {
    assert.deepEqual(updateEnv(machine, easJson, app), {
      PATH: "/bin",
      EXPO_NO_DOTENV: "1",
      ...profileEnv(easJson, app),
    });
    assert.equal(updateEnv(machine, easJson, app).APP_VARIANT, app);
  }
  assert.deepEqual(profileEnv(easJson, "testflight"), profileEnv(easJson, "preview"));
});

test("an update that would leave the phone without its server is refused", () => {
  const settings = {
    EXPO_PUBLIC_API_URL: "http://localhost:3900",
    EXPO_PUBLIC_SITE_URL: "https://a.test",
  };
  assert.throws(
    () => updateEnv({}, { build: { preview: { env: settings } } }, "preview"),
    /API_URL/,
  );
  assert.throws(() => updateEnv({}, { build: { preview: {} } }, "preview"), /API_URL/);
  assert.throws(() => updateEnv({}, { build: {} }, "preview"), /no build profile/);
});

test("only committed code that is on main is sent", () => {
  assert.equal(checkoutProblem({ changes: "", isOnMain: true }), null);
  assert.match(checkoutProblem({ changes: " M app.json", isOnMain: true }), /not committed/);
  assert.match(checkoutProblem({ changes: "", isOnMain: false }), /not on main/);
});

test("a phone whose build does not match is left out and named, one with no builds is not", () => {
  const ios = { platform: "ios", hasMatch: true, hasBuilds: true };
  const android = { platform: "android", hasMatch: false, hasBuilds: true };
  assert.deepEqual(splitPlatforms([ios, android]), { ready: ["ios"], needBuild: ["android"] });
  const none = { ...android, hasBuilds: false };
  assert.deepEqual(splitPlatforms([ios, none]), { ready: ["ios"], needBuild: [] });
});

test("the update goes to its channel, made afresh, with no questions", () => {
  const given = { channel: "preview", environment: "preview", message: "Fix it", platform: "ios" };
  const words = updateArguments(given);
  assert.equal(words[0], "update");
  for (const [name, value] of [
    ["--channel", "preview"],
    ["--platform", "ios"],
  ]) {
    assert.equal(words[words.indexOf(name) + 1], value);
  }
  assert.ok(words.includes("--clear-cache") && words.includes("--non-interactive"));
  assert.ok(
    words.includes("--message=Fix it"),
    "in one word, so that it can't be read as an instruction",
  );
});

test("a new app is only ever the preview one, and the iPhone's goes on to TestFlight", () => {
  const profileOf = (words) => words[words.indexOf("--profile") + 1];
  const iphone = buildArguments(["ios"]);
  assert.equal(profileOf(iphone), "testflight");
  assert.ok(iphone.includes("--auto-submit") && iphone.includes("--non-interactive"));
  const android = buildArguments(["android"]);
  assert.equal(profileOf(android), "preview");
  assert.ok(!android.includes("--auto-submit"));
  for (const wrong of [[], ["production"], ["toString"], ["ios", "--profile"]]) {
    assert.throws(() => buildArguments(wrong), /Use: node/);
  }
});
