import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../../common/logger.service.js";
import type { NotificationAdapters } from "./notification.adapter.js";
import type { NotificationService, QueueNotification } from "./notification.service.js";
import { OneTimeCodeMessages } from "./one-time-code-messages.js";

const INDIAN = "+919876543210";
const BRITISH = "+447911123456";
const EMAIL = "ira@example.com";
const ABOUT = { entityType: "demo_request", id: "r-1" } as const;

function build(
  options: {
    nodeEnv?: "production" | "test";
    whatsapp?: boolean;
    sms?: boolean;
    bounced?: string[];
    failing?: string[];
    /** The last WhatsApp code isn't known to have arrived. */
    missed?: boolean;
  } = {},
) {
  const queue = vi.fn(async ({ channel }: QueueNotification) => {
    if (options.failing?.includes(channel)) throw new Error("redis down");
    return { suppressed: false as const, notificationId: "n-1" };
  });
  const service = {
    queue,
    isWhatsappReady: async () => options.whatsapp ?? false,
    hasMissedWhatsapp: async () => options.missed ?? false,
    suppressedAmong: async (addresses: string[]) =>
      new Set(addresses.filter((address) => options.bounced?.includes(address))),
  };
  const warn = vi.fn();
  const messages = new OneTimeCodeMessages(
    service as unknown as NotificationService,
    { warn } as unknown as AppLogger,
    { isLive: () => options.sms ?? false } as unknown as NotificationAdapters,
    { NODE_ENV: options.nodeEnv ?? "production" },
  );
  return { messages, queue, warn };
}

describe("OneTimeCodeMessages (D-442)", () => {
  it("sends the same code by WhatsApp and by email, whatever the person's settings", async () => {
    const { messages, queue } = build({ whatsapp: true });
    expect(await messages.send("482913", { phone: BRITISH, email: EMAIL }, ABOUT)).toEqual([
      "whatsapp",
      "email",
    ]);
    const shared = {
      recipientType: "external",
      recipientId: "r-1",
      templateKey: "auth.client_otp",
      variables: { code: "482913" },
      required: true,
    };
    expect(queue.mock.calls.map(([message]) => message)).toEqual([
      expect.objectContaining({ ...shared, channel: "whatsapp", recipientAddress: BRITISH }),
      expect.objectContaining({ ...shared, channel: "email", recipientAddress: EMAIL }),
    ]);
  });

  it("falls back to SMS for an Indian mobile alone, and only where a provider is live", async () => {
    const live = build({ sms: true }).messages;
    expect(await live.waysTo({ phone: INDIAN, email: null })).toEqual(["sms"]);
    expect(await live.waysTo({ phone: BRITISH, email: null })).toEqual([]);
    expect(await build().messages.waysTo({ phone: INDIAN, email: EMAIL })).toEqual(["email"]);
  });

  it("texts the next code to an Indian mobile that the last one didn't reach on WhatsApp", async () => {
    const missed = build({ whatsapp: true, sms: true, missed: true }).messages;
    const to = (phone: string) => ({ phone, email: null });
    expect(await missed.send("482913", to(INDIAN), ABOUT)).toEqual(["sms"]);
    expect(await missed.send("482913", to(BRITISH), ABOUT)).toEqual(["whatsapp"]);
    const noTexts = build({ whatsapp: true, missed: true }).messages;
    expect(await noTexts.send("482913", to(INDIAN), ABOUT)).toEqual(["whatsapp"]);
    const arrived = build({ whatsapp: true, sms: true }).messages;
    expect(await arrived.send("482913", to(INDIAN), ABOUT)).toEqual(["whatsapp"]);
  });

  it("counts the stand-in as SMS off the production server, for any number", async () => {
    const { messages } = build({ nodeEnv: "test" });
    expect(await messages.waysTo({ phone: BRITISH, email: null })).toEqual(["sms"]);
    expect(await messages.waysNow()).toEqual(["sms", "email"]);
  });

  it("leaves out an email that messages come back from (D-213)", async () => {
    const { messages } = build({ bounced: [EMAIL] });
    expect(await messages.waysTo({ phone: null, email: EMAIL })).toEqual([]);
  });

  it("is content with one way of the two, and throws when neither works", async () => {
    const one = build({ whatsapp: true, failing: ["whatsapp"] });
    expect(await one.messages.send("482913", { phone: INDIAN, email: EMAIL }, ABOUT)).toEqual([
      "email",
    ]);
    expect(JSON.stringify(one.warn.mock.calls)).not.toMatch(/482913|9876543210/);
    const none = build({ whatsapp: true, failing: ["whatsapp", "email"] });
    await expect(
      none.messages.send("482913", { phone: INDIAN, email: EMAIL }, ABOUT),
    ).rejects.toThrow("no way left");
  });
});
