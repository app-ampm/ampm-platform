import { createHash } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { solveChallenge, startOwnCheck, type AskChallenge } from "./own-check";

/* AMPM's own check in the browser (D-334): the puzzle solved, and asked for again when it is spent. */

const CHALLENGE = { challenge: "payload.signature", bits: 9, expiresInSeconds: 1800 };

describe("solveChallenge", () => {
  it("answers with a number whose hash starts with the zero bits asked for", async () => {
    const token = await solveChallenge(CHALLENGE, () => false);
    expect(token).toMatch(/^ampm\.payload\.signature\.\d+$/);
    const hash = createHash("sha256")
      .update((token ?? "").slice("ampm.".length))
      .digest();
    expect(hash.readUInt16BE(0)).toBeLessThan(2 ** (16 - CHALLENGE.bits));
  });

  it("stops when nobody waits for it any more", async () => {
    expect(await solveChallenge({ ...CHALLENGE, bits: 24 }, () => true)).toBeNull();
  });
});

describe("startOwnCheck", () => {
  const ask = vi.fn<AskChallenge>();
  const on = { onChecking: vi.fn(), onPass: vi.fn(), onFail: vi.fn() };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    ask.mockReset().mockResolvedValue(CHALLENGE);
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const passes = (count: number) =>
    vi.waitFor(() => expect(on.onPass).toHaveBeenCalledTimes(count), { timeout: 5000 });

  it("asks again before its token ends, so a form never holds one that will be refused", async () => {
    const check = startOwnCheck(ask, "300010", on);
    await passes(1);
    await vi.advanceTimersByTimeAsync((CHALLENGE.expiresInSeconds - 60) * 1000);
    await passes(2);
    expect(ask.mock.calls).toEqual([["300010"], ["renewal"]]);
    check.remove();
    await vi.advanceTimersByTimeAsync(CHALLENGE.expiresInSeconds * 1000);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it("fails once when no puzzle comes", async () => {
    ask.mockRejectedValue(new Error("429"));
    startOwnCheck(ask, "slow", on);
    await vi.advanceTimersByTimeAsync(0);
    expect(on.onFail.mock.calls).toEqual([[true]]);
    expect(on.onPass).not.toHaveBeenCalled();
  });

  it("says so when this browser cannot hash", async () => {
    vi.stubGlobal("crypto", {});
    startOwnCheck(ask, "slow", on);
    await vi.advanceTimersByTimeAsync(0);
    vi.unstubAllGlobals();
    expect(on.onFail.mock.calls).toEqual([[false]]);
  });

  it("listens only to its latest run, and to none once removed", async () => {
    const check = startOwnCheck(ask, "slow", on);
    check.reset();
    await passes(1);
    const removed = startOwnCheck(ask, "slow", on);
    removed.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(on.onPass).toHaveBeenCalledTimes(1);
    expect(on.onFail).not.toHaveBeenCalled();
  });
});
