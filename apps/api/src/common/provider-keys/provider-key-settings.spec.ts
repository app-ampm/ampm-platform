import { providerKeyFields, providerKeySet } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { loadEnv, type Env } from "../../env.js";
import { rebuiltOnChange } from "./rebuilt-on-change.js";
import { serverValues, settingsOf, shutValues, type KeyValues } from "./provider-key-settings.js";

const BASE = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://ampm:ampm@localhost:5432/ampm_test",
  IDENTITY_PROVIDER: "local",
  IDENTITY_LOCAL_SECRET: "change-me-a-synthetic-secret-long-enough-for-this",
};

/** One made-up whole set of each. */
const SETS = {
  email: { apiKey: "re_change-me_0001", from: "AMPM <a@example.com>", webhookSecret: null },
  payments: { keyId: "rzp_test_synthetic", keySecret: "s", webhookSecret: "w" },
  sms: {
    provider: "2factor",
    apiKey: "k",
    senderId: "AMPMVS",
    signInTemplate: "1",
    hotelFormTemplate: null,
    entityId: "2",
    showsCodes: "false",
  },
  whatsapp: {
    accessToken: "t",
    phoneNumberId: "106540352242922",
    appSecret: "s",
    verifyToken: "v",
  },
  expo: { accessToken: "t", sendsPush: "true" },
} as const satisfies Record<string, KeyValues>;

describe("the settings a set of keys stands for (D-436)", () => {
  it.each(providerKeySet.options)("%s: what goes in comes out, by every part", (set) => {
    const env = loadEnv({ ...BASE, ...settingsOf(set, SETS[set]) });
    expect(serverValues(set, env)).toEqual(SETS[set]);
    expect(Object.keys(SETS[set])).toEqual(providerKeyFields(set));
    expect(serverValues(set, loadEnv(BASE))).toBeNull();
  });

  it("names Resend for email and Razorpay for payments, and takes an empty part away", () => {
    expect(settingsOf("email", SETS.email)).toMatchObject({
      EMAIL_PROVIDER: "smtp",
      SMTP_HOST: "smtp.resend.com",
      RESEND_WEBHOOK_SECRET: undefined,
    });
    expect(settingsOf("payments", SETS.payments)["PAYMENT_PROVIDER"]).toBe("razorpay");
    expect(settingsOf("expo", { ...SETS.expo, sendsPush: "false" })["PUSH_PROVIDER"]).toBe(
      "console",
    );
  });
});

describe("a set that can't be opened (D-436)", () => {
  it("keeps payments and sign-in codes as they were, with secrets nobody has", () => {
    const shown = { ...SETS.payments, keyId: "rzp_live_synthetic", keySecret: "…cret" };
    const payments = shutValues("payments", shown);
    expect(payments).toMatchObject({ keyId: "rzp_live_synthetic" });
    for (const part of ["keySecret", "webhookSecret"]) {
      expect(payments?.[part]).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(shutValues("sms", { ...SETS.sms, apiKey: "…k" })).toMatchObject({
      provider: "2factor",
      showsCodes: "false",
      apiKey: expect.stringMatching(/^[0-9a-f]{64}$/),
    });
  });

  it("gives the rest to the server's own", () => {
    for (const set of ["email", "whatsapp", "expo"] as const) {
      expect(shutValues(set, SETS[set])).toBeNull();
    }
  });
});

describe("rebuiltOnChange", () => {
  it("makes it once, and again only when a setting it is made from changed", () => {
    const env = { SMTP_PASSWORD: "one", PORT: 1 } as unknown as Env;
    let made = 0;
    const now = rebuiltOnChange(env, ["SMTP_PASSWORD"], () => (made += 1));
    expect([now(), now()]).toEqual([1, 1]);
    Object.assign(env, { PORT: 2 });
    expect(now()).toBe(1);
    Object.assign(env, { SMTP_PASSWORD: "two" });
    expect([now(), now()]).toEqual([2, 2]);
  });
});
