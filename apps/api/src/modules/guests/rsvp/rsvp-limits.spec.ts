import { randomBytes } from "node:crypto";

import { createMemoryLogger, RSVP_ERRORS } from "@ampm/core";
import { describe, expect, it } from "vitest";

import type { AppLogger } from "../../../common/logger.service.js";
import { RateLimitStore, type RateLimitHit } from "../../../common/rate-limit/rate-limit.store.js";
import { KeyRing } from "../../../identity/key-ring.js";
import type { SignInKeys } from "../../../identity/sign-in-keys.js";
import { RSVP_ASK_LIMITS, RSVP_CODE_TRIES, RSVP_FIND_LIMITS, RsvpLimits } from "./rsvp-limits.js";

/* What stops somebody trying names and numbers on a wedding's link (D-364). */

class CountingStore extends RateLimitStore {
  readonly counts = new Map<string, number>();

  async hit(key: string): Promise<RateLimitHit> {
    const count = (this.counts.get(key) ?? 0) + 1;
    this.counts.set(key, count);
    return { count, resetMs: 90_500 };
  }
}

class BrokenStore extends RateLimitStore {
  hit(): Promise<RateLimitHit> {
    return Promise.reject(new Error("connect ECONNREFUSED"));
  }
}

const keys = { guestLinks: KeyRing.of(randomBytes(32)) } as unknown as SignInKeys;
const limitsOn = (store: RateLimitStore) =>
  new RsvpLimits(store, createMemoryLogger().logger as unknown as AppLogger, keys);
const PHONE = "+919876500001";
const ask = { ip: "203.0.113.7", linkId: "link-1", phone: PHONE };

describe("looking for a household", () => {
  it("lets one number try ten times an hour, and says when to come back", async () => {
    const limits = limitsOn(new CountingStore());
    for (let at = 0; at < RSVP_FIND_LIMITS.phonePerHour; at += 1) await limits.allowFind(ask);
    await expect(limits.allowFind(ask)).rejects.toMatchObject({
      code: "rate_limited",
      message: RSVP_ERRORS.tooMany,
      retryAfterSeconds: 91,
    });
    await expect(limits.allowFind({ ...ask, phone: "+919876500002" })).resolves.toBeUndefined();
    await expect(limits.allowFind({ ...ask, linkId: "link-2" })).resolves.toBeUndefined();
  });

  it("counts by network, number and link, and spends no later window once one is full", async () => {
    const store = new CountingStore();
    const limits = limitsOn(store);
    for (let at = 0; at < 12; at += 1) await limits.allowFind(ask).catch(() => undefined);
    expect([...store.counts.values()]).toEqual([12, 12, 10, 10]);
  });

  it("AC-34.2: lets the largest wedding answer in one hour from one link, each of them missing once", async () => {
    const limits = limitsOn(new CountingStore());
    const households = Array.from({ length: 1500 }, (_, at) => ({
      ...{ ...ask, ip: `198.18.${Math.floor(at / 250)}.${at % 250}` },
      phone: `+9190010${String(at).padStart(5, "0")}`,
    }));
    for (const who of [...households, ...households]) await limits.allowFind(who);
    const next = { ...ask, phone: "+919876500009" };
    await expect(limits.allowFind(next)).rejects.toMatchObject({ code: "rate_limited" });
  });

  it("keeps no number in a key", async () => {
    const store = new CountingStore();
    await limitsOn(store).allowFind(ask);
    expect([...store.counts.keys()].join(" ")).not.toContain("98765");
  });

  it("finds nobody while it cannot count", async () => {
    await expect(limitsOn(new BrokenStore()).allowFind(ask)).rejects.toMatchObject({
      message: RSVP_ERRORS.unavailable,
    });
  });
});

describe("a code", () => {
  it("takes five tries, and opens once", async () => {
    const limits = limitsOn(new CountingStore());
    const tries = [];
    for (let at = 0; at <= RSVP_CODE_TRIES; at += 1)
      tries.push(await limits.allowCodeTry("one", 1000));
    expect(tries).toEqual([true, true, true, true, true, false]);
    expect(await limits.allowCodeTry("another", 1000)).toBe(true);
    expect([await limits.spendCode("one", 1000), await limits.spendCode("one", 1000)]).toEqual([
      true,
      false,
    ]);
  });

  it("opens nothing while it cannot count", async () => {
    const limits = limitsOn(new BrokenStore());
    await expect(limits.allowCodeTry("one", 1000)).rejects.toMatchObject({
      message: RSVP_ERRORS.unavailable,
    });
  });
});

describe("writing to the RSVP team", () => {
  it("takes nothing of the network's allowance once the household has written too often", async () => {
    const store = new CountingStore();
    const limits = limitsOn(store);
    const from = { ip: ask.ip, householdId: "household-1" };
    const { householdPerHour } = RSVP_ASK_LIMITS;
    for (let at = 0; at < householdPerHour + 5; at += 1) {
      await limits.allowAsk(from).catch(() => undefined);
    }
    expect(Object.fromEntries(store.counts)).toEqual({
      "rsvp:ask:household-1:hour": householdPerHour + 5,
      "rsvp:ask:household-1:day": householdPerHour,
      [`rsvp:ask:network:day:${ask.ip}`]: householdPerHour,
    });
  });
});
