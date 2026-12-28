import { afterEach, describe, expect, it, vi } from "vitest";
import { type CodeChannel, SIGN_IN_ERRORS } from "@ampm/core";

import type { AppLogger } from "../../common/logger.service.js";
import {
  MemoryRateLimitStore,
  type RateLimitHit,
} from "../../common/rate-limit/rate-limit.store.js";
import { requestContext } from "../../common/request-context.js";
import type { Env } from "../../env.js";
import type { AuthTokenService } from "../../identity/auth-token.service.js";
import { hashOneTimeCode } from "../../identity/one-time-code.js";
import { signInKeysFor } from "../../identity/sign-in-keys.js";
import type {
  CodeAddresses,
  CodeSubject,
  OneTimeCodeMessages,
} from "../admin/notification/one-time-code-messages.js";
import { ClientCodes } from "./client-codes.service.js";

const KEYS = signInKeysFor({
  IDENTITY_PROVIDER: "local",
  IDENTITY_LOCAL_SECRET: "a-development-secret-that-is-long-enough-32",
});
const CLIENT = { id: "client-1", phone: "+919876543210", email: "cara@example.com" };

/** The one live code a client has, as `auth_tokens` keeps it: newest only, five tries, reserved first. */
function tokensFake() {
  let live: { tokenHash: string; attempts: number; used: boolean } | null = null;
  const fake = {
    issueOneTimeCode: vi.fn(async (_userId: string, tokenHash: string) => {
      live = { tokenHash, attempts: 0, used: false };
    }),
    findLiveOneTimeCode: vi.fn(async () =>
      live && !live.used
        ? { id: "code-1", tokenHash: live.tokenHash, attempts: live.attempts }
        : null,
    ),
    claimAttempt: vi.fn(async () => {
      if (!live || live.used || live.attempts >= 5) return false;
      live.attempts += 1;
      return true;
    }),
    burnIfSpent: vi.fn(async () => {
      if (live && live.attempts >= 5) live.used = true;
    }),
    markUsedIfLive: vi.fn(async () => {
      if (!live || live.used) return false;
      live.used = true;
      return true;
    }),
  };
  return fake;
}

class DownLimiter extends MemoryRateLimitStore {
  override async hit(): Promise<RateLimitHit> {
    throw new Error("redis down");
  }
}

function harness(
  options: {
    echo?: boolean;
    nodeEnv?: string;
    limiter?: MemoryRateLimitStore;
    /** The ways the code really takes to this account. */
    ways?: CodeChannel[];
  } = {},
) {
  const tokens = tokensFake();
  const send = vi.fn(
    async (_code: string, _to: CodeAddresses, _about: CodeSubject) =>
      options.ways ?? (["sms", "email"] satisfies CodeChannel[]),
  );
  const waysNow = async (): Promise<CodeChannel[]> => ["sms", "email"];
  const logger = { info: vi.fn(), warn: vi.fn() };
  const env = {
    NODE_ENV: options.nodeEnv ?? "development",
    CLIENT_OTP_SCREEN_ECHO: options.echo ?? false,
  } as unknown as Env;
  const codes = new ClientCodes(
    KEYS,
    env,
    tokens as unknown as AuthTokenService,
    { send, waysNow } as unknown as OneTimeCodeMessages,
    options.limiter ?? new MemoryRateLimitStore(),
    logger as unknown as AppLogger,
  );
  return { codes, tokens, send, logger };
}

describe("ClientCodes (D-147)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends one code to both addresses, keeps only its HMAC, and keeps it off screen by default", async () => {
    const { codes, tokens, send } = harness();
    const sent = await codes.send(CLIENT);
    expect(sent).toEqual({ expiresInSeconds: 300, resendAfterSeconds: 30, by: ["sms", "email"] });
    const [code = "", to, about] = send.mock.calls[0] ?? [];
    expect(to).toMatchObject({ phone: CLIENT.phone, email: CLIENT.email });
    expect(about).toEqual({ entityType: "user", id: CLIENT.id });
    expect(code).toMatch(/^\d{6}$/);
    const stored = tokens.issueOneTimeCode.mock.calls[0]?.[1];
    expect(stored).not.toContain(code);
    expect(stored).toBe(hashOneTimeCode(CLIENT.id, code, KEYS?.otpKey ?? Buffer.alloc(0)));
  });

  it("returns the code for the screen only while the on-screen code is switched on", async () => {
    const sent = await harness({ echo: true }).codes.send(CLIENT);
    expect(sent.screenCode).toMatch(/^\d{6}$/);
  });

  it("shows it in production only to an account nothing can reach (D-442)", async () => {
    const live = { echo: true, nodeEnv: "production" };
    expect((await harness(live).codes.send(CLIENT)).screenCode).toBeUndefined();
    const noEmail = { ...CLIENT, email: null };
    const unreachable = await harness({ ...live, ways: [] }).codes.send(noEmail);
    expect(unreachable.screenCode).toMatch(/^\d{6}$/);
    // Nothing else of the answer tells the two apart.
    expect(unreachable.by).toEqual(["sms", "email"]);
    // One whose email AMPM stopped writing to, and one that is to prove an address, are never shown.
    const stopped = await harness({ ...live, ways: [] }).codes.send(CLIENT);
    expect(stopped.screenCode).toBeUndefined();
    const proves = { phone: CLIENT.phone };
    const demo = await harness({ ...live, ways: [] }).codes.send({ ...noEmail, proves });
    expect(demo.screenCode).toBeUndefined();
  });

  it("holds a code that proves an address to that address (D-442)", async () => {
    const { codes } = harness({ echo: true });
    const byMobile = { ...CLIENT, email: null, proves: { phone: CLIENT.phone } };
    const code = (await codes.send(byMobile)).screenCode ?? "";
    const byEmail = { id: CLIENT.id, proves: { email: CLIENT.email } };
    await expect(codes.verify(byEmail, code)).rejects.toThrow(SIGN_IN_ERRORS.invalidClientCode);
    await codes.verify(byMobile, code);
  });

  it("holds an account to five codes an hour whichever address is typed, and says so to nobody (D-442)", async () => {
    const { codes, logger } = harness();
    for (let i = 0; i < 5; i += 1) expect(await codes.allowAccount(CLIENT.id)).toBe(true);
    expect(await codes.allowAccount(CLIENT.id)).toBe(false);
    expect(logger.warn).toHaveBeenCalledWith("auth.client_code_account_limit", {
      userId: CLIENT.id,
    });
  });

  it("accepts the code once; a wrong one counts, and five wrong ones burn it", async () => {
    const first = harness({ echo: true });
    const code = (await first.codes.send(CLIENT)).screenCode ?? "";
    await first.codes.verify(CLIENT, code);
    await expect(first.codes.verify(CLIENT, code)).rejects.toThrow(
      SIGN_IN_ERRORS.invalidClientCode,
    );

    const second = harness({ echo: true });
    const live = (await second.codes.send(CLIENT)).screenCode ?? "";
    const wrong = live === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i += 1) {
      await expect(second.codes.verify(CLIENT, wrong)).rejects.toThrow(
        SIGN_IN_ERRORS.invalidClientCode,
      );
    }
    await expect(second.codes.verify(CLIENT, live)).rejects.toThrow(
      SIGN_IN_ERRORS.invalidClientCode,
    );
    // Five tries were reserved; the burned code is no longer live, so the sixth reserves nothing.
    expect(second.tokens.claimAttempt).toHaveBeenCalledTimes(5);
  });

  /** Asks for `count` codes 31 seconds apart, past the pause each time. */
  async function spaced(codes: ClientCodes, count: number): Promise<void> {
    for (let i = 0; i < count; i += 1) {
      vi.advanceTimersByTime(31_000);
      await codes.allow(CLIENT.phone);
    }
  }

  it("pauses 30 seconds between two codes for the same number", async () => {
    vi.useFakeTimers();
    const { codes } = harness();
    await codes.allow(CLIENT.phone);
    await expect(codes.allow(CLIENT.phone)).rejects.toThrow(SIGN_IN_ERRORS.clientCodeTooSoon);
    vi.advanceTimersByTime(31_000);
    await codes.allow(CLIENT.phone);
  });

  it("allows five codes an hour for a number", async () => {
    vi.useFakeTimers();
    const { codes } = harness();
    await spaced(codes, 5);
    vi.advanceTimersByTime(31_000);
    await expect(codes.allow(CLIENT.phone)).rejects.toThrow(SIGN_IN_ERRORS.clientCodeLimit);
  });

  it("allows ten codes a day for a number, however they are spread", async () => {
    vi.useFakeTimers();
    const { codes } = harness();
    await spaced(codes, 5);
    vi.advanceTimersByTime(60 * 60 * 1000);
    await spaced(codes, 5);
    vi.advanceTimersByTime(60 * 60 * 1000);
    await expect(codes.allow(CLIENT.phone)).rejects.toThrow(SIGN_IN_ERRORS.clientCodeLimit);
  });

  /** Asks or types from one network. */
  const from = <T>(ip: string, act: () => Promise<T>): Promise<T> =>
    requestContext.run({ requestId: "r1", ip, principal: null, access: null }, act);

  it("keeps a number's codes for its owner when a stranger has asked for all of theirs", async () => {
    vi.useFakeTimers();
    const { codes } = harness();
    for (let i = 0; i < 40; i += 1) {
      vi.advanceTimersByTime(31_000);
      await from("203.0.113.9", () => codes.allow(CLIENT.phone)).catch(() => undefined);
    }
    vi.advanceTimersByTime(31_000);
    await expect(from("203.0.113.9", () => codes.allow(CLIENT.phone))).rejects.toThrow(
      SIGN_IN_ERRORS.clientCodeLimit,
    );
    await from("198.51.100.7", () => codes.allow(CLIENT.phone));
  });

  it("keeps an account's codes for its owner when a stranger has asked for all of theirs (D-442)", async () => {
    const { codes } = harness();
    for (let i = 0; i < 40; i += 1) {
      await from("203.0.113.9", () => codes.allowAccount(CLIENT.id));
    }
    expect(await from("203.0.113.9", () => codes.allowAccount(CLIENT.id))).toBe(false);
    expect(await from("198.51.100.7", () => codes.allowAccount(CLIENT.id))).toBe(true);
  });

  it("sends an account at most twenty codes an hour, however many networks ask (D-442)", async () => {
    const { codes } = harness();
    let allowed = 0;
    for (let i = 0; i < 40; i += 1) {
      if (await from(`203.0.113.${i}`, () => codes.allowAccount(CLIENT.id))) allowed += 1;
    }
    expect(allowed).toBe(20);
  });

  it("a request refused for the hour uses up nothing of the day", async () => {
    vi.useFakeTimers();
    const { codes } = harness();
    await spaced(codes, 5);
    for (let i = 0; i < 20; i += 1) {
      vi.advanceTimersByTime(31_000);
      await expect(codes.allow(CLIENT.phone)).rejects.toThrow(SIGN_IN_ERRORS.clientCodeLimit);
    }
    vi.advanceTimersByTime(60 * 60 * 1000);
    await spaced(codes, 5);
  });

  it("texts a number at most forty times a day, however many networks ask", async () => {
    vi.useFakeTimers();
    const { codes } = harness();
    let sent = 0;
    for (let i = 0; i < 60; i += 1) {
      vi.advanceTimersByTime(20 * 60 * 1000);
      const asked = from(`203.0.113.${i}`, () => codes.allow(CLIENT.phone));
      await asked.then(() => (sent += 1)).catch(() => undefined);
    }
    expect(sent).toBe(40);
  });

  it("takes fifteen tries from a network over one code after another, and none of them anybody else's", async () => {
    const { codes } = harness();
    for (let i = 0; i < 15; i += 1) await from("203.0.113.9", () => codes.allowTry(CLIENT.phone));
    await expect(from("203.0.113.9", () => codes.allowTry(CLIENT.phone))).rejects.toThrow(
      SIGN_IN_ERRORS.clientCodeTries,
    );
    await from("198.51.100.7", () => codes.allowTry(CLIENT.phone));
  });

  it("notes a number many networks are trying, once", async () => {
    const { codes, logger } = harness();
    for (let i = 0; i < 70; i += 1) {
      await from(`203.0.113.${i}`, () => codes.allowTry(CLIENT.phone));
    }
    expect(logger.warn.mock.calls).toEqual([["auth.client_code_many_tries", { tries: 60 }]]);
  });

  it("issues no code when the limiter cannot count (fails closed, 503)", async () => {
    const { codes, logger } = harness({ limiter: new DownLimiter() });
    await expect(codes.allow(CLIENT.phone)).rejects.toThrow(SIGN_IN_ERRORS.clientCodesUnavailable);
    expect(logger.warn).toHaveBeenCalledWith("auth.client_code_throttle_unavailable", {});
  });

  it("warns at every production boot while codes are shown on screen, and only then", () => {
    const shown = harness({ echo: true, nodeEnv: "production" });
    shown.codes.onModuleInit();
    expect(shown.logger.warn).toHaveBeenCalledWith(
      "auth.client_code_screen_echo_on",
      expect.any(Object),
    );
    const hidden = harness({ echo: false, nodeEnv: "production" });
    hidden.codes.onModuleInit();
    expect(hidden.logger.warn).not.toHaveBeenCalled();
  });
});
