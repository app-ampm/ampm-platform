import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

/* What a preview or store build leaves out of Android's list of permissions (app.config.ts). */

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(APP, "package.json"));
const config = readFileSync(join(APP, "app.config.ts"), "utf8");
const [, list = ""] = /const UNUSED_ANDROID_PERMISSIONS = \[([^\]]*)\]/.exec(config) ?? [];
const leftOut = [...list.matchAll(/"([^"]+)"/g)].map(([, name]) => name);

describe("the Android permissions the app leaves out", () => {
  it("are read from app.config.ts", () => {
    assert.ok(leftOut.includes("android.permission.READ_EXTERNAL_STORAGE"));
  });

  // Without it Android 14 and newer close the app as it opens: the package asks for word of a screenshot at once.
  it("hold none that expo-screen-capture declares for Android 14 and newer", () => {
    const folder = dirname(require.resolve("expo-screen-capture/package.json"));
    const manifest = readFileSync(join(folder, "android/src/main/AndroidManifest.xml"), "utf8");
    const needed = [...manifest.matchAll(/android:name="([^"]+)" android:minSdkVersion="34"/g)];
    assert.ok(needed.length > 0, "expo-screen-capture no longer declares one: look at it again");
    for (const [, name] of needed) assert.ok(!leftOut.includes(name), `${name} has to stay`);
  });
});
