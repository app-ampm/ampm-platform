import { describe, expect, it } from "vitest";

import { loadEnv } from "./env.js";

const BASE = {
  DATABASE_URL: "postgres://localhost:5432/ampm",
  IDENTITY_PROVIDER: "local",
  // Built at run time so no secret-looking literal sits in the repository.
  IDENTITY_LOCAL_SECRET: "s".repeat(40),
};
const KEYS = { WHATSAPP_ACCESS_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "1" };

describe("loadEnv: WhatsApp (D-436, D-439)", () => {
  it("runs without any of it, and with the two keys alone, as they were saved before the reports", () => {
    expect(loadEnv(BASE).WHATSAPP_ACCESS_TOKEN).toBeUndefined();
    expect(loadEnv({ ...BASE, ...KEYS }).WHATSAPP_APP_SECRET).toBeUndefined();
  });

  it("takes neither half of a pair alone", () => {
    expect(() => loadEnv({ ...BASE, WHATSAPP_ACCESS_TOKEN: "t" })).toThrow(
      /WHATSAPP_PHONE_NUMBER_ID/,
    );
    const secret = { ...BASE, ...KEYS, WHATSAPP_APP_SECRET: "s" };
    expect(() => loadEnv(secret)).toThrow(/WHATSAPP_VERIFY_TOKEN/);
    expect(() => loadEnv({ ...BASE, ...KEYS, WHATSAPP_VERIFY_TOKEN: "v" })).toThrow(
      /WHATSAPP_APP_SECRET/,
    );
    expect(loadEnv({ ...secret, WHATSAPP_VERIFY_TOKEN: "v" }).WHATSAPP_VERIFY_TOKEN).toBe("v");
  });
});
