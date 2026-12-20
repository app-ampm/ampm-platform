import { describe, expect, it } from "vitest";

import { loadEnv } from "./env.js";

const BASE = {
  DATABASE_URL: "postgres://localhost:5432/ampm",
  IDENTITY_PROVIDER: "local",
  // Built at run time so no secret-looking literal sits in the repository.
  IDENTITY_LOCAL_SECRET: "s".repeat(40),
};

describe("loadEnv: push notifications (D-245)", () => {
  it("sends none by default", () => {
    expect(loadEnv(BASE).PUSH_PROVIDER).toBe("console");
  });

  it("needs the Expo account's access token to send through Expo", () => {
    expect(() => loadEnv({ ...BASE, PUSH_PROVIDER: "expo" })).toThrow(/EXPO_ACCESS_TOKEN/);
    const expo = { ...BASE, PUSH_PROVIDER: "expo", EXPO_ACCESS_TOKEN: "expo-token" };
    expect(loadEnv(expo).PUSH_PROVIDER).toBe("expo");
  });
});
