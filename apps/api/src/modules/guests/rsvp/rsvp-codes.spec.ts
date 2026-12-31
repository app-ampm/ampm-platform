import { randomBytes } from "node:crypto";

import { createMemoryLogger } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../../common/logger.service.js";
import type { Env } from "../../../env.js";
import { KeyRing } from "../../../identity/key-ring.js";
import { SecretBox } from "../../../identity/secret-box.js";
import type { SignInKeys } from "../../../identity/sign-in-keys.js";
import type { OneTimeCodeMessages } from "../../admin/notification/one-time-code-messages.js";
import { openTicket } from "./rsvp-code-ticket.js";
import { RsvpCodes } from "./rsvp-codes.service.js";
import type { RsvpLimits } from "./rsvp-limits.js";
import type { RsvpRepository } from "./rsvp.repository.js";

/* What a guest's page learns while a code is on its way in production: nothing about the list (AC-10.11). */

const LINK = { id: "0192f1a0-0000-7000-8000-000000000001" };
const HOUSEHOLD = "0192f1a0-0000-7000-8000-000000000002";
const ASHA = { name: "Asha Sen", phone: "+919876500001" };
const box = new SecretBox(KeyRing.of(randomBytes(32)));

function codes(env: Partial<Env>, send = vi.fn(async () => ["sms"])) {
  const messages = { waysTo: async () => ["sms"], send } as unknown as OneTimeCodeMessages;
  const limits = {
    allowCodeTry: async () => true,
    spendCode: async () => true,
  } as unknown as RsvpLimits;
  return new RsvpCodes(
    { emailOf: async () => null } as unknown as RsvpRepository,
    messages,
    limits,
    createMemoryLogger().logger as unknown as AppLogger,
    { guestCodes: box } as unknown as SignInKeys,
    env as Env,
  );
}
const PRODUCTION = { NODE_ENV: "production", CLIENT_OTP_SCREEN_ECHO: true } as const;

describe("RsvpCodes in production", () => {
  it("answers before anything is sent, and never with the code", async () => {
    const send = vi.fn(async () => ["sms"]);
    const known = await codes(PRODUCTION, send).issue(LINK, { ...ASHA, householdId: HOUSEHOLD });
    const unknown = await codes(PRODUCTION).issue(LINK, { ...ASHA, householdId: null });
    expect(send).not.toHaveBeenCalled();
    expect(Object.keys(known.answer)).toEqual(Object.keys(unknown.answer));
    expect(known.answer).not.toHaveProperty("screenCode");
    expect(known.answer.ticket).toHaveLength(unknown.answer.ticket.length);
    expect([await known.deliver(), await unknown.deliver()]).toEqual([true, false]);
  });

  it("says when nothing took the code, so the team hears of them", async () => {
    const failing = vi.fn(() => Promise.reject(new Error("the relay is down")));
    const { deliver } = await codes(PRODUCTION, failing).issue(LINK, {
      ...ASHA,
      householdId: HOUSEHOLD,
    });
    expect(await deliver()).toBe(false);
  });

  it("takes no code five minutes later, nor one for nobody", async () => {
    const service = codes(PRODUCTION);
    const { answer } = await service.issue(LINK, { ...ASHA, householdId: HOUSEHOLD });
    const { code } = openTicket(box, answer.ticket) ?? { code: "" };
    vi.useFakeTimers({ now: Date.now() + 301_000 });
    await expect(service.take(LINK, answer.ticket, code)).rejects.toMatchObject({
      code: "validation_failed",
    });
    vi.useRealTimers();
    expect(await service.take(LINK, answer.ticket, code)).toBe(HOUSEHOLD);

    const { answer: ofNobody } = await service.issue(LINK, { ...ASHA, householdId: null });
    const guess = openTicket(box, ofNobody.ticket)?.code ?? "";
    await expect(service.take(LINK, ofNobody.ticket, guess)).rejects.toMatchObject({
      code: "validation_failed",
    });
  });
});
