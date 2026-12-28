import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadEnv } from "../../env.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { SignInKeys } from "../../identity/sign-in-keys.js";
import type { AppLogger } from "../logger.service.js";
import type { KeyValues } from "./provider-key-settings.js";
import type { ProviderKeyRow, ProviderKeysRepository } from "./provider-keys.repository.js";
import { ProviderKeysStore } from "./provider-keys.store.js";

/** What the server itself was started with: a test key, and the codes on the screen. */
const SERVER = {
  NODE_ENV: "test",
  DATABASE_URL: "postgresql://ampm:ampm@localhost:5432/ampm_test",
  IDENTITY_PROVIDER: "local",
  IDENTITY_LOCAL_SECRET: "change-me-a-synthetic-secret-long-enough-for-this",
  PAYMENT_PROVIDER: "razorpay",
  RAZORPAY_KEY_ID: "rzp_test_synthetic",
  RAZORPAY_KEY_SECRET: "change-me-own-secret",
  RAZORPAY_WEBHOOK_SECRET: "change-me-own-hook",
  CLIENT_OTP_SCREEN_ECHO: "true",
};

const PAYMENTS = {
  keyId: "rzp_live_synthetic",
  keySecret: "change-me-secret",
  webhookSecret: "change-me-hook",
};
const SMS = {
  provider: "msg91",
  apiKey: "change-me-sms",
  senderId: null,
  signInTemplate: "1",
  hotelFormTemplate: null,
  entityId: null,
  showsCodes: "false",
};
const WHATSAPP = { accessToken: "change-me-token", phoneNumberId: "200" };

const PASTED = new Date("2026-12-27T10:00:00Z");

const row = (setKey: string, values: KeyValues, more: Partial<ProviderKeyRow> = {}) => ({
  ...{ id: setKey, setKey, sealed: JSON.stringify(values), shownJson: values },
  ...{ updatedAt: PASTED, editor: { name: "Asha Rao" } },
  ...more,
});

/** A store over what `all` answers; the seal of the tests is no seal at all, and "broken" can't be opened. */
function storeOver(all: () => Promise<readonly ProviderKeyRow[]>) {
  const env = loadEnv();
  const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() };
  const seal = { seal: (text: string) => text, open: (text: string) => text };
  const store = new ProviderKeysStore(
    env,
    { providerKeys: seal } as unknown as SignInKeys,
    { all } as unknown as ProviderKeysRepository,
    logger as unknown as AppLogger,
  );
  return { env, store, logger };
}

async function storeOf(rows: readonly ProviderKeyRow[]) {
  const made = storeOver(async () => rows);
  await made.store.refresh();
  return made;
}

describe("the pasted keys over the server's own (D-436)", () => {
  beforeEach(() => {
    for (const [name, value] of Object.entries(SERVER)) vi.stubEnv(name, value);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("holds what was pasted, and says since when", async () => {
    const { env, store } = await storeOf([row("payments", PAYMENTS), row("sms", SMS)]);
    expect(env).toMatchObject({
      RAZORPAY_KEY_ID: PAYMENTS.keyId,
      RAZORPAY_KEY_SECRET: PAYMENTS.keySecret,
      CLIENT_OTP_SCREEN_ECHO: false,
    });
    expect(store.changedAt("payments")).toEqual(PASTED);
    expect(store.changedAt("whatsapp")).toBeNull();
    expect(store.settingsWithout("payments").RAZORPAY_KEY_ID).toBe("rzp_test_synthetic");
  });

  it("shuts payments and codes that can't be opened, instead of going back to test keys and the screen", async () => {
    const sealed = "broken";
    const { env, store, logger } = await storeOf([
      row("payments", PAYMENTS, { sealed }),
      row("sms", SMS, { sealed }),
      row("whatsapp", WHATSAPP, { sealed }),
    ]);
    expect(env).toMatchObject({
      RAZORPAY_KEY_ID: PAYMENTS.keyId,
      SMS_PROVIDER: "msg91",
      CLIENT_OTP_SCREEN_ECHO: false,
    });
    expect(env.RAZORPAY_KEY_SECRET).toMatch(/^[0-9a-f]{64}$/);
    expect(env.WHATSAPP_ACCESS_TOKEN).toBeUndefined();
    expect(store.held("payments")).toMatchObject({ source: "portal", values: null });
    expect(logger.error).toHaveBeenCalledWith("provider_keys.unreadable", { set: "payments" });
  });

  it("leaves out only the set the server can't run with", async () => {
    const half = row("whatsapp", { ...WHATSAPP, phoneNumberId: null });
    const { env, logger } = await storeOf([row("sms", SMS), half]);
    expect(env.CLIENT_OTP_SCREEN_ECHO).toBe(false);
    expect(env.WHATSAPP_ACCESS_TOKEN).toBeUndefined();
    expect(logger.error).toHaveBeenCalledWith("provider_keys.refused", { sets: ["whatsapp"] });
  });

  it("shuts payments the server can't run with, instead of going back to its own", async () => {
    vi.stubEnv("PAYMENT_PROVIDER", "stub");
    for (const name of ["KEY_ID", "KEY_SECRET", "WEBHOOK_SECRET"]) {
      vi.stubEnv(`RAZORPAY_${name}`, undefined);
    }
    const half = row("payments", { ...PAYMENTS, keySecret: null });
    const { env, logger } = await storeOf([row("sms", SMS), half]);
    expect(env).toMatchObject({ PAYMENT_PROVIDER: "razorpay", CLIENT_OTP_SCREEN_ECHO: false });
    expect(env.RAZORPAY_KEY_SECRET).toMatch(/^[0-9a-f]{64}$/);
    expect(logger.error).toHaveBeenCalledWith("provider_keys.refused", { sets: ["payments"] });
  });

  it("starts before its table is there, as the container stack does, and takes the keys up later", async () => {
    const noTable = new Prisma.PrismaClientKnownRequestError("no table", {
      code: "P2021",
      clientVersion: "test",
    });
    const all = vi.fn(async () => [row("sms", SMS)]).mockRejectedValueOnce(noTable);
    const { env, store, logger } = storeOver(all);
    await store.onModuleInit();
    store.onApplicationShutdown();
    expect(env.CLIENT_OTP_SCREEN_ECHO).toBe(true);
    expect(logger.warn).toHaveBeenCalledWith("provider_keys.no_table_yet", {});
    await store.refresh();
    expect(env.CLIENT_OTP_SCREEN_ECHO).toBe(false);
  });

  it("does not start when it can't read them for any other reason", async () => {
    const { store } = storeOver(async () => {
      throw new Error("the database is away");
    });
    await expect(store.onModuleInit()).rejects.toThrow("the database is away");
  });
});
