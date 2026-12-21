import { describe, expect, it } from "vitest";

import { isRazorpayTestKey, loadEnv } from "./env.js";

/** Production on Razorpay, everything else already valid (env.spec.ts holds the full list). */
const PRODUCTION = {
  NODE_ENV: "production",
  DATABASE_URL: "postgres://localhost:5432/ampm",
  // Built at run time so no secret-looking literal sits in the repository.
  AUTH_TOKEN_SECRET: "t".repeat(40),
  AUTH_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
  EMAIL_PROVIDER: "smtp",
  SMTP_HOST: "smtp.example.com",
  EMAIL_FROM: "AMPM <no-reply@ampm.example>",
  WEB_APP_URL: "https://app.ampm.example",
  PUBLIC_SITE_URL: "https://site.ampm.example",
  TRUST_PROXY: "1",
  REDIS_URL: "redis://redis:6379",
  BOT_CHECK_PROVIDER: "siteverify",
  BOT_CHECK_URL: "https://challenges.cloudflare.com/turnstile/v0/siteverify",
  BOT_CHECK_SECRET: "b".repeat(20),
  PAYMENT_PROVIDER: "razorpay",
  RAZORPAY_KEY_SECRET: "k".repeat(20),
  RAZORPAY_WEBHOOK_SECRET: "w".repeat(20),
  STORAGE_PROVIDER: "s3",
  SMS_PROVIDER: "2factor",
  SMS_API_KEY: "sms-api-key",
  SMS_OTP_TEMPLATE: "1707000000000000001",
  SMS_SENDER_ID: "AMPMVS",
  AV_PROVIDER: "clamav",
  CLAMAV_HOST: "clamav",
};
const TEST_KEY = ["rzp", "test", "key"].join("_");
const LIVE_KEY = ["rzp", "live", "key"].join("_");

describe("loadEnv: Razorpay test keys in production (D-247)", () => {
  it("refuses a test key", () => {
    expect(() => loadEnv({ ...PRODUCTION, RAZORPAY_KEY_ID: TEST_KEY })).toThrow(
      /RAZORPAY_KEY_ID.*refused in production/s,
    );
  });

  it("accepts it while the pre-launch allowance is on", () => {
    const env = loadEnv({
      ...PRODUCTION,
      RAZORPAY_KEY_ID: TEST_KEY,
      RAZORPAY_TEST_MODE_ALLOWED: "true",
    });
    expect(env.RAZORPAY_TEST_MODE_ALLOWED).toBe(true);
    expect(isRazorpayTestKey(env)).toBe(true);
  });

  it("accepts a live key without it", () => {
    const env = loadEnv({ ...PRODUCTION, RAZORPAY_KEY_ID: LIVE_KEY });
    expect(isRazorpayTestKey(env)).toBe(false);
  });

  it("leaves test keys alone outside production", () => {
    const env = loadEnv({
      ...PRODUCTION,
      NODE_ENV: "development",
      RAZORPAY_KEY_ID: TEST_KEY,
    });
    expect(env.RAZORPAY_TEST_MODE_ALLOWED).toBe(false);
  });
});

describe("loadEnv: the metrics port (D-247)", () => {
  it("opens no metrics listener unless set", () => {
    expect(loadEnv({ ...PRODUCTION, RAZORPAY_KEY_ID: LIVE_KEY }).METRICS_PORT).toBeUndefined();
    const env = loadEnv({ ...PRODUCTION, RAZORPAY_KEY_ID: LIVE_KEY, METRICS_PORT: "9464" });
    expect(env.METRICS_PORT).toBe(9464);
  });
});
