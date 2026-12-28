import { describe, expect, it } from "vitest";

import {
  endOfKey,
  PROVIDER_KEY_VALUES,
  providerKeyFields,
  providerKeySet,
  saveProviderKeys,
  SECRET_KEY_FIELDS,
} from "./provider-keys";

describe("the providers' keys (D-436)", () => {
  it("notices a key pasted into the wrong box, and one with something around it", () => {
    const save = (apiKey: string) =>
      saveProviderKeys.safeParse({ set: "email", values: { apiKey } }).success;
    expect(save("re_synthetic_key_0001")).toBe(true);
    expect(save("  re_synthetic_key_0001\n")).toBe(true);
    expect(save("rzp_live_synthetic")).toBe(false);
    expect(save("re_synthetic key")).toBe(false);
    expect(save("")).toBe(false);
  });

  it("takes a sender as an address, or as a name and an address, and never a second line", () => {
    const { from } = PROVIDER_KEY_VALUES.email.shape;
    expect(from.safeParse("AMPM <hello@example.com>").success).toBe(true);
    expect(from.safeParse("hello@example.com").success).toBe(true);
    expect(from.safeParse("AMPM hello@example.com").success).toBe(false);
    expect(from.safeParse("AMPM <hello@example.com>\nBcc: x@example.com").success).toBe(false);
  });

  it("takes no short word for the secret that says a payment is real", () => {
    const save = (webhookSecret: string) =>
      saveProviderKeys.safeParse({ set: "payments", values: { webhookSecret } });
    expect(save("change-me-0123456789abcd").success).toBe(true);
    expect(save("change-me-0123456789abc").error?.issues[0]?.message).toContain("24 characters");
  });

  it("asks for a mobile with SMS, which only a real message can try", () => {
    const sms = { set: "sms", values: { apiKey: "synthetic-key" } };
    expect(saveProviderKeys.safeParse(sms).success).toBe(false);
    expect(saveProviderKeys.safeParse({ ...sms, testMobile: "+919876543210" }).success).toBe(true);
    expect(saveProviderKeys.safeParse({ ...sms, testMobile: "9876543210" }).success).toBe(false);
  });

  it("drops a part that belongs to another set", () => {
    const parsed = saveProviderKeys.parse({
      set: "whatsapp",
      values: { accessToken: "synthetic", keySecret: "x" },
    });
    expect(parsed.values).toEqual({ accessToken: "synthetic" });
  });

  it("does without what Meta's delivery reports take, so keys saved before them stay whole (D-439)", () => {
    const whatsapp = { accessToken: "synthetic", phoneNumberId: "100000000000001" };
    const saved = { ...whatsapp, appSecret: null, verifyToken: null };
    expect(PROVIDER_KEY_VALUES.whatsapp.parse(saved)).toEqual(saved);
    const { success } = saveProviderKeys.safeParse({ set: "whatsapp", values: whatsapp });
    expect(success).toBe(true);
  });

  it("names every secret of a set among its parts", () => {
    for (const set of providerKeySet.options) {
      expect(SECRET_KEY_FIELDS[set].length).toBeGreaterThan(0);
      expect(providerKeyFields(set)).toEqual(expect.arrayContaining([...SECRET_KEY_FIELDS[set]]));
    }
  });

  it("shows a secret by its end, and nothing of a short one", () => {
    expect(endOfKey("re_synthetic_4f2a")).toBe("…4f2a");
    expect(endOfKey("short")).toBe("…");
  });
});
