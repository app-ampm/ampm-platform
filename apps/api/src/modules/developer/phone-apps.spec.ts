import { describe, expect, it } from "vitest";

import { askExpo } from "./expo.js";
import { toPhoneApps } from "./phone-apps.view.js";

const made = (changes: Record<string, unknown> = {}) => ({
  status: "FINISHED",
  appVersion: "1.0.0",
  appBuildVersion: "8",
  completedAt: "2026-12-25T05:00:00Z",
  gitCommitHash: "a".repeat(40),
  runtime: { version: "one" },
  ...changes,
});
const sent = (changes: Record<string, unknown> = {}) => ({
  platform: "ios",
  message: "Forms keep their button",
  createdAt: "2026-12-25T19:58:00Z",
  gitCommitHash: "b".repeat(40),
  runtime: { version: "one" },
  ...changes,
});
const answer = (ios: unknown[], android: unknown[], updates: unknown[]) => ({
  app: { byFullName: { ios, android, updateBranchByName: { updates } } },
});

describe("the apps on phones, from Expo's answer (D-437)", () => {
  it("names the newest finished app and the last update that fits it", () => {
    const other = sent({ message: "For another app", runtime: { version: "two" } });
    const [ios, android] = toPhoneApps(answer([made()], [], [other, sent()])) ?? [];
    expect(ios).toEqual({
      platform: "ios",
      build: {
        version: "1.0.0",
        number: "8",
        madeAt: "2026-12-25T05:00:00.000Z",
        commit: "a".repeat(40),
      },
      making: "no",
      update: {
        message: "Forms keep their button",
        sentAt: "2026-12-25T19:58:00.000Z",
        commit: "b".repeat(40),
      },
    });
    expect(android).toEqual({ platform: "android", build: null, making: "no", update: null });
  });

  it("says when a new one is being made, and when the last try failed", () => {
    const next = (status: string) =>
      toPhoneApps(answer([made({ status, completedAt: null }), made()], [], []))?.[0];
    expect(next("IN_PROGRESS")).toMatchObject({ making: "yes", build: { number: "8" } });
    expect(next("ERRORED")).toMatchObject({ making: "failed", build: { number: "8" } });
    expect(next("CANCELED")).toMatchObject({ making: "no" });
  });

  it("makes nothing of an answer it can't read", () => {
    expect(toPhoneApps({ app: {} })).toBeNull();
  });
});

describe("askExpo", () => {
  const asked = (status: number, body: unknown) =>
    askExpo("synthetic", "{ x }", {}, async () => new Response(JSON.stringify(body), { status }));

  it("tells no token, a refused one and no answer apart", async () => {
    expect(await askExpo(null, "{ x }", {})).toEqual({ state: "no_key" });
    expect(await asked(401, { errors: [{ message: "The bearer token is invalid." }] })).toEqual({
      state: "key_refused",
    });
    expect(
      await asked(200, { errors: [{ message: "Experience does not exist." }], data: null }),
    ).toEqual({ state: "key_refused" });
    expect(await asked(500, { errors: [{ message: "Internal error" }] })).toEqual({
      state: "no_answer",
    });
    expect(await asked(200, { data: { x: 1 } })).toEqual({ state: "known", data: { x: 1 } });
    const offline = askExpo("synthetic", "{ x }", {}, async () => {
      throw new Error("offline");
    });
    expect(await offline).toEqual({ state: "no_answer" });
  });
});
