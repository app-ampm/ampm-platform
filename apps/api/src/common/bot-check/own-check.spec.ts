import { beforeEach, describe, expect, it, vi } from "vitest";

import { MemoryRateLimitStore, type RateLimitStore } from "../rate-limit/rate-limit.store.js";
import { StubBotCheckAdapter } from "./bot-check.adapter.js";
import {
  BotCheckWithFallback,
  OWN_CHECK_HOURLY_LIMIT,
  OWN_CHECK_NETWORK_LIMIT,
  OWN_CHECK_TTL_MS,
  OwnCheck,
} from "./own-check.js";
import { solve } from "./testing/solve.js";

/*
 * AMPM's own check (D-334), for a visitor Turnstile fails: a signed puzzle, good once, for one action and
 * for half an hour, with a ceiling on how many are taken in an hour.
 */

const logger = { info: vi.fn(), warn: vi.fn() };
// Built at run time, so no secret-looking literal sits in the repository.
const SECRET = "b".repeat(24);
const SITE = { remoteIp: "203.0.113.1" };
const FOR_CODE = { ...SITE, expectedAction: "hf_code" };

let clock = 0;
const ownCheck = (store: RateLimitStore = new MemoryRateLimitStore(), secret?: string) =>
  new OwnCheck(secret ?? SECRET, store, logger, () => clock);

beforeEach(() => {
  clock = Date.parse("2026-12-23T12:00:00Z");
  vi.clearAllMocks();
});

describe("OwnCheck", () => {
  it("takes a solved challenge once", async () => {
    const own = ownCheck();
    const token = solve(own.issue({ reason: "300010" }));
    expect(await own.verify(token, SITE)).toBe(true);
    expect(await own.verify(token, SITE)).toBe(false);
    expect(logger.info).toHaveBeenCalledWith("bot_check.own_challenge", {
      action: null,
      reason: "300010",
    });
    expect(logger.warn).toHaveBeenCalledWith("bot_check.own_refused", { reason: "used" });
  });

  it("takes it only for the action it was issued for", async () => {
    const own = ownCheck();
    expect(await own.verify(solve(own.issue({ action: "hf_code" })), FOR_CODE)).toBe(true);
    expect(await own.verify(solve(own.issue({})), FOR_CODE)).toBe(false);
    expect(await own.verify(solve(own.issue({ action: "hf_code" })), SITE)).toBe(false);
  });

  it("refuses an answer that comes too late", async () => {
    const own = ownCheck();
    const token = solve(own.issue({}));
    clock += OWN_CHECK_TTL_MS;
    expect(await own.verify(token, SITE)).toBe(false);
    expect(logger.warn).toHaveBeenCalledWith("bot_check.own_refused", { reason: "expired" });
  });

  it("refuses a wrong answer, a changed challenge, another key's and anything unreadable", async () => {
    const own = ownCheck();
    const token = solve(own.issue({}));
    const [mark, payload, signature, answer] = token.split(".");
    // Sixteen neighbours: that all of them solve it too is not going to happen.
    const wrong = await Promise.all(
      Array.from({ length: 16 }, (_, step) =>
        own.verify(`${mark}.${payload}.${signature}.${Number(answer) + step + 1}`, SITE),
      ),
    );
    expect(wrong).toContain(false);
    expect(await own.verify(`${mark}.${payload}A.${signature}.${answer}`, SITE)).toBe(false);
    const other = ownCheck(new MemoryRateLimitStore(), "c".repeat(24));
    expect(await other.verify(token, SITE)).toBe(false);
    for (const nonsense of ["", "ampm.", "ampm.a.b.c", "ampm.a.b", undefined])
      expect(await own.verify(nonsense, SITE)).toBe(false);
  });

  it("stops at the hour's ceiling for an action, and leaves the other forms alone", async () => {
    // Already at the ceiling for the website's forms; each answer itself is new.
    const store: RateLimitStore = {
      hit: (key) =>
        Promise.resolve({
          count: key === "bot:own:hour:site" ? OWN_CHECK_HOURLY_LIMIT + 1 : 1,
          resetMs: 1,
        }),
    };
    const own = ownCheck(store);
    expect(await own.verify(solve(own.issue({})), SITE)).toBe(false);
    expect(logger.warn).toHaveBeenCalledWith("bot_check.own_refused", { reason: "hourly_limit" });
    expect(await own.verify(solve(own.issue({ action: "hf_code" })), FOR_CODE)).toBe(true);
  });

  it("takes only so many from one network, and lets it use none of the others'", async () => {
    const counted: string[] = [];
    const memory = new MemoryRateLimitStore();
    const store: RateLimitStore = {
      hit: (key, windowMs) => {
        counted.push(key);
        return memory.hit(key, windowMs);
      },
    };
    const own = ownCheck(store);
    for (let sent = 0; sent < OWN_CHECK_NETWORK_LIMIT; sent += 1) {
      expect(await own.verify(solve(own.issue({})), SITE)).toBe(true);
    }
    expect(await own.verify(solve(own.issue({})), SITE)).toBe(false);
    expect(logger.warn).toHaveBeenCalledWith("bot_check.own_refused", { reason: "network_limit" });
    const shared = counted.filter((key) => key === "bot:own:hour:site");
    expect(shared).toHaveLength(OWN_CHECK_NETWORK_LIMIT);
    expect(await own.verify(solve(own.issue({})), { remoteIp: "198.51.100.7" })).toBe(true);
  });

  it("fails closed when nothing can count the answer", async () => {
    const own = ownCheck({ hit: () => Promise.reject(new Error("store down")) });
    expect(await own.verify(solve(own.issue({})), SITE)).toBe(false);
  });
});

describe("BotCheckWithFallback", () => {
  it("sends AMPM's own answers to its own check, and every other token to the provider", async () => {
    const own = ownCheck();
    const check = new BotCheckWithFallback(new StubBotCheckAdapter(), own);
    expect(await check.verify(solve(own.issue({})), SITE)).toBe(true);
    expect(await check.verify("turnstile-token", SITE)).toBe(true);
    // The stub would take any token; one that claims to be AMPM's own never reaches it.
    expect(await check.verify("ampm.forged", SITE)).toBe(false);
    expect(await check.verify(undefined, SITE)).toBe(false);
  });
});
