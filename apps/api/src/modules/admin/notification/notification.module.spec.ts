import { createMemoryLogger } from "@ampm/core";
import { describe, expect, it } from "vitest";

import type { AppLogger } from "../../../common/logger.service.js";
import type { Env } from "../../../env.js";
import { ConsoleNotificationAdapter } from "./notification.adapter.js";
import { buildAdapters } from "./notification.module.js";
import {
  PushNotificationAdapter,
  type PushDeviceStore,
  type PushTransport,
} from "./push.adapter.js";
import { SmtpEmailAdapter } from "./smtp-email.adapter.js";
import { TemplateWhatsappAdapter } from "./whatsapp.adapter.js";

function env(overrides: Partial<Env> = {}): Env {
  return {
    EMAIL_PROVIDER: "console",
    SMTP_PORT: 587,
    SMTP_SECURE: false,
    EMAIL_FROM: "AMPM <no-reply@localhost>",
    ...overrides,
  } as unknown as Env;
}

describe("buildAdapters (per-channel registry)", () => {
  it("routes email to the SMTP adapter when EMAIL_PROVIDER is smtp, and other channels to console", () => {
    const { logger } = createMemoryLogger();
    const registry = buildAdapters(
      env({ EMAIL_PROVIDER: "smtp", SMTP_HOST: "smtp.example" }),
      logger as unknown as AppLogger,
    );
    expect(registry.for("email")).toBeInstanceOf(SmtpEmailAdapter);
    for (const channel of ["sms", "whatsapp", "push"] as const) {
      expect(registry.for(channel)).toBeInstanceOf(ConsoleNotificationAdapter);
    }
  });

  it("routes email to the console stub when EMAIL_PROVIDER is console", () => {
    const { logger } = createMemoryLogger();
    const registry = buildAdapters(env(), logger as unknown as AppLogger);
    expect(registry.for("email")).toBeInstanceOf(ConsoleNotificationAdapter);
  });

  it("routes push to the push adapter, and calls it live, only with a transport (D-245)", () => {
    const logger = createMemoryLogger().logger as unknown as AppLogger;
    const devices: PushDeviceStore = {
      devicesOf: async () => [],
      forget: async () => undefined,
      awaitReceipts: async () => undefined,
    };
    const transport: PushTransport = { send: async () => [], receipts: async () => new Map() };
    const live = buildAdapters(env(), logger, { transport: () => transport, devices });
    expect(live.for("push")).toBeInstanceOf(PushNotificationAdapter);
    expect(live.isLive("push")).toBe(true);
    const off = buildAdapters(env(), logger, { transport: () => null, devices });
    expect(off.for("push")).toBeInstanceOf(ConsoleNotificationAdapter);
    expect(off.isLive("push")).toBe(false);
  });

  it("looks for keys once more before it takes a channel for one without a provider (D-436)", async () => {
    const { logger } = createMemoryLogger();
    const settings = env();
    let looked = 0;
    const look = async () => {
      looked += 1;
      Object.assign(settings, { WHATSAPP_ACCESS_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "1" });
    };
    const registry = buildAdapters(settings, logger as unknown as AppLogger, undefined, look);
    expect(await registry.isLiveNow("whatsapp")).toBe(true);
    expect(await registry.isLiveNow("whatsapp")).toBe(true);
    expect(looked).toBe(1);
  });

  it("sends by a key pasted while it runs, and by the same sender until the next change (D-436)", () => {
    const { logger } = createMemoryLogger();
    const settings = env();
    const registry = buildAdapters(settings, logger as unknown as AppLogger);
    const stub = registry.for("whatsapp");
    expect(registry.isLive("whatsapp")).toBe(false);
    Object.assign(settings, { WHATSAPP_ACCESS_TOKEN: "t", WHATSAPP_PHONE_NUMBER_ID: "1" });
    const live = registry.for("whatsapp");
    expect(live).toBeInstanceOf(TemplateWhatsappAdapter);
    expect(registry.for("whatsapp")).toBe(live);
    expect(registry.isLive("whatsapp")).toBe(true);
    Object.assign(settings, { WHATSAPP_ACCESS_TOKEN: undefined });
    expect(registry.for("whatsapp")).toBe(stub);
  });
});
