import { isAppError, type ProviderKeySet } from "@ampm/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Env } from "../../env.js";
import { ProviderKeyTry, type TryFor } from "./provider-key-try.js";

const SECRETS = ["synthetic-secret", "change-me-secret", "synthetic-token"];
const env = (changes: Partial<Env>) => changes as Env;
const NOBODY: TryFor = { email: null, mobile: null };

/** How a try ends when the provider answers so: nothing when it is fine, else the code and the part it is about. */
async function tried(
  set: ProviderKeySet,
  settings: Env,
  answer: Response | Error,
  to: TryFor = NOBODY,
) {
  const fetched = vi.fn(async (_url: string, _init?: RequestInit) => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
  vi.stubGlobal("fetch", fetched);
  const error: unknown = await new ProviderKeyTry().run(set, settings, to).then(
    () => null,
    (caught: unknown) => caught,
  );
  for (const [url] of fetched.mock.calls) {
    for (const secret of SECRETS) expect(url).not.toContain(secret);
  }
  if (error === null) return "fine";
  if (!isAppError(error)) throw error;
  for (const secret of SECRETS) expect(JSON.stringify(error.toEnvelope())).not.toContain(secret);
  return [error.code, error.details?.[0]?.path].filter(Boolean).join(" ");
}

const json = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

describe("a key is tried with its provider before it is saved (D-436)", () => {
  afterEach(() => vi.unstubAllGlobals());

  const razorpay = env({
    RAZORPAY_KEY_ID: "rzp_test_synthetic",
    RAZORPAY_KEY_SECRET: "change-me-secret",
  });
  const meta = env({ WHATSAPP_ACCESS_TOKEN: "synthetic-token", WHATSAPP_PHONE_NUMBER_ID: "1" });
  const expo = env({ EXPO_ACCESS_TOKEN: "synthetic-token" });

  it("Razorpay: a key it doesn't know is refused, an outage is not taken for one", async () => {
    expect(await tried("payments", razorpay, json(200))).toBe("fine");
    expect(await tried("payments", razorpay, json(401))).toBe("validation_failed values.keySecret");
    expect(await tried("payments", razorpay, json(502))).toBe("unavailable");
    expect(await tried("payments", razorpay, new Error("offline"))).toBe("unavailable");
  });

  it("Meta: the token and the number are told apart", async () => {
    expect(await tried("whatsapp", meta, json(200))).toBe("fine");
    expect(await tried("whatsapp", meta, json(401))).toBe("validation_failed values.accessToken");
    expect(await tried("whatsapp", meta, json(400))).toBe("validation_failed values.phoneNumberId");
    expect(await tried("whatsapp", meta, json(500))).toBe("unavailable");
  });

  it("Meta: a wrong app secret is noticed, as every report would be turned away for it (D-439)", async () => {
    const reports = env({ ...meta, WHATSAPP_APP_SECRET: "change-me-secret" });
    expect(await tried("whatsapp", reports, json(200))).toBe("fine");
    const answers = [json(200), json(400)];
    const asked: string[] = [];
    const fetched = async (url: string) => {
      asked.push(url);
      return answers.shift();
    };
    vi.stubGlobal("fetch", fetched);
    const save = new ProviderKeyTry().run("whatsapp", reports, NOBODY);
    await expect(save).rejects.toMatchObject({ details: [{ path: "values.appSecret" }] });
    expect(asked[1]).toMatch(/&appsecret_proof=[0-9a-f]{64}$/);
    expect(asked.join(" ")).not.toMatch(/synthetic-|change-me/);
  });

  it("Expo: the token must see AMPM's app", async () => {
    expect(await tried("expo", expo, json(200, { data: { app: {} } }))).toBe("fine");
    expect(await tried("expo", expo, json(401))).toBe("validation_failed values.accessToken");
    expect(await tried("expo", expo, new Error("offline"))).toBe("unavailable");
  });

  it("SMS: one real message in the sign-in template's words, and the provider's code when it says no", async () => {
    const sms = env({
      SMS_PROVIDER: "2factor",
      SMS_API_KEY: "synthetic-secret",
      SMS_SENDER_ID: "AMPMVS",
      SMS_OTP_TEMPLATE: "1",
      SMS_DLT_ENTITY_ID: "2",
    });
    const to = { email: null, mobile: "+919876543210" };
    const yes = json(200, { Status: "Success", Details: "ref" });
    expect(await tried("sms", sms, yes, to)).toBe("fine");
    const no = json(200, { Status: "Error", Details: "Invalid key for 9876543210" });
    expect(await tried("sms", sms, no, to)).toBe("validation_failed values.apiKey");
  });

  it("email: goes nowhere from a login without one", async () => {
    expect(await tried("email", env({}), json(200))).toBe("validation_failed values.apiKey");
  });
});
