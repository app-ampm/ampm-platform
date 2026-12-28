import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

import {
  leadingZeroBits,
  OWN_CHECK_PREFIX,
  type BotCheckChallenge,
  type BotCheckChallengeRequest,
  type Logger,
} from "@ampm/core";
import { z } from "zod";

import { clientKey } from "../rate-limit/client-key.js";
import type { RateLimitStore } from "../rate-limit/rate-limit.store.js";
import type { BotCheckAdapter, BotCheckOptions } from "./bot-check.adapter.js";

/** Zero bits an answer needs: about 33,000 tries, a second or so on a phone. */
export const OWN_CHECK_BITS = 15;

/** How long a challenge can be answered: time to fill in a form. */
export const OWN_CHECK_TTL_MS = 30 * 60_000;

const HOUR = 60 * 60_000;

/**
 * Answers taken in an hour for one action, over every network. The puzzle slows a script down, it does
 * not stop one, so this bounds what a flood can leave behind; passes from Turnstile are never counted.
 */
export const OWN_CHECK_HOURLY_LIMIT = 100;

/**
 * How many of those one network may have: enough for the people behind one office or one mobile address, and
 * counted first, so that no single place uses up everyone's.
 */
export const OWN_CHECK_NETWORK_LIMIT = 12;

/** What a challenge says about itself, under AMPM's signature. */
const claims = z.object({
  id: z.string().min(1),
  expiresAt: z.number().int(),
  action: z.string().nullable(),
});
type Claims = z.infer<typeof claims>;

type SpendRefusal = "used" | "network_limit" | "hourly_limit" | "store";

/** `<payload>.<signature>.<answer>`: base64url twice, then a whole number. */
const ANSWER = /^([\w-]{1,512})\.([\w-]{43})\.(\d{1,16})$/;

/** Reads a signed payload; null when it is not a challenge's. */
function readClaims(payload: string): Claims | null {
  try {
    const parsed = claims.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * AMPM's own check (D-334), for a visitor Turnstile fails: a signed challenge the page solves by trying
 * numbers until a SHA-256 starts with enough zero bits. It is a lighter check than Turnstile, so each
 * challenge is good once, for one action and for {@link OWN_CHECK_TTL_MS}, and only
 * {@link OWN_CHECK_HOURLY_LIMIT} answers an hour are taken for an action, {@link OWN_CHECK_NETWORK_LIMIT} of
 * them from one network. No secret of its own: the key
 * is derived from the bot check's, or made at start in development.
 */
export class OwnCheck implements BotCheckAdapter {
  private readonly key: Buffer;

  constructor(
    secret: string | undefined,
    private readonly store: RateLimitStore,
    private readonly logger: Pick<Logger, "info" | "warn">,
    private readonly now: () => number = Date.now,
  ) {
    const from = secret ?? randomBytes(32).toString("hex");
    this.key = createHmac("sha256", from).update("ampm.own-check").digest();
  }

  /**
   * A new challenge for the form's action; logs why Turnstile did not do the check.
   *
   * @example
   * ownCheck.issue({ action: "hf_code", reason: "300010" });
   */
  issue({ action, reason }: BotCheckChallengeRequest): BotCheckChallenge {
    const claim: Claims = {
      id: randomUUID(),
      expiresAt: this.now() + OWN_CHECK_TTL_MS,
      action: action ?? null,
    };
    const payload = Buffer.from(JSON.stringify(claim)).toString("base64url");
    this.logger.info("bot_check.own_challenge", { action: claim.action, reason: reason ?? null });
    return {
      challenge: `${payload}.${this.sign(payload).toString("base64url")}`,
      bits: OWN_CHECK_BITS,
      expiresInSeconds: OWN_CHECK_TTL_MS / 1000,
    };
  }

  /**
   * Whether the token answers a challenge AMPM issued for this action, in time and for the first time.
   * Never throws; a store that cannot count refuses it (fails closed). The options' hostname is not
   * something a page can prove here, so it is not read.
   */
  async verify(
    token: string | undefined,
    { expectedAction, remoteIp }: BotCheckOptions,
  ): Promise<boolean> {
    const claim = this.read(token ?? "");
    const refusal =
      claim === null
        ? "answer"
        : (this.mismatch(claim, expectedAction) ?? (await this.spend(claim, clientKey(remoteIp))));
    if (refusal === null) this.logger.info("bot_check.own_passed", { action: claim?.action });
    else this.logger.warn("bot_check.own_refused", { reason: refusal });
    return refusal === null;
  }

  private sign(payload: string): Buffer {
    return createHmac("sha256", this.key).update(payload).digest();
  }

  /** The challenge a token answers: signed by AMPM, with enough zero bits; null otherwise. */
  private read(token: string): Claims | null {
    if (!token.startsWith(OWN_CHECK_PREFIX)) return null;
    const answer = token.slice(OWN_CHECK_PREFIX.length);
    const [, payload, signature] = ANSWER.exec(answer) ?? [];
    if (!payload || !signature) return null;
    const given = Buffer.from(signature, "base64url");
    const expected = this.sign(payload);
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
    const hash = createHash("sha256").update(answer).digest();
    return leadingZeroBits(hash) >= OWN_CHECK_BITS ? readClaims(payload) : null;
  }

  private mismatch(claim: Claims, expectedAction: string | undefined): "expired" | "action" | null {
    if (claim.expiresAt <= this.now()) return "expired";
    return claim.action === (expectedAction ?? null) ? null : "action";
  }

  /**
   * Counts the answer: refused when it was used before, or when the hour's answers are spent, this network's own
   * before everyone's.
   */
  private async spend({ id, action }: Claims, network: string): Promise<SpendRefusal | null> {
    try {
      const use = await this.store.hit(`bot:own:used:${id}`, OWN_CHECK_TTL_MS);
      if (use.count > 1) return "used";
      const form = action ?? "site";
      const own = await this.store.hit(`bot:own:network:${form}:${network}`, HOUR);
      if (own.count > OWN_CHECK_NETWORK_LIMIT) return "network_limit";
      const hour = await this.store.hit(`bot:own:hour:${form}`, HOUR);
      return hour.count > OWN_CHECK_HOURLY_LIMIT ? "hourly_limit" : null;
    } catch {
      return "store";
    }
  }
}

/**
 * The public forms' check as their services see it: an answer to AMPM's own challenge goes to
 * {@link OwnCheck}, every other token to the configured provider.
 *
 * @example
 * new BotCheckWithFallback(new SiteverifyBotCheckAdapter(url, secret, logger), ownCheck);
 */
export class BotCheckWithFallback implements BotCheckAdapter {
  constructor(
    readonly provider: BotCheckAdapter,
    private readonly own: OwnCheck,
  ) {}

  verify(token: string | undefined, options: BotCheckOptions): Promise<boolean> {
    const check = token?.startsWith(OWN_CHECK_PREFIX) ? this.own : this.provider;
    return check.verify(token, options);
  }
}
