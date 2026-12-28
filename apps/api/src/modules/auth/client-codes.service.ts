import { createHash } from "node:crypto";

import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { errors, SIGN_IN_ERRORS, type ClientCodeSent } from "@ampm/core";

import { AppLogger } from "../../common/logger.service.js";
import { clientKey } from "../../common/rate-limit/client-key.js";
import { RateLimitStore } from "../../common/rate-limit/rate-limit.store.js";
import { requestContext } from "../../common/request-context.js";
import { ENV, type Env } from "../../env.js";
import { AuthTokenService } from "../../identity/auth-token.service.js";
import {
  generateOneTimeCode,
  hashOneTimeCode,
  ONE_TIME_CODE_TTL_MS,
  oneTimeCodeMatches,
} from "../../identity/one-time-code.js";
import type { ProvedAddress } from "../../identity/self-opened-demos.service.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../identity/sign-in-keys.js";
import {
  type CodeAddresses,
  OneTimeCodeMessages,
} from "../admin/notification/one-time-code-messages.js";

/** Codes for a number or email from one network: an hour's and a day's worth, and the pause before the next one (D-147). */
const HOUR_MS = 60 * 60 * 1000;
const CODES_PER_HOUR = 5;
const CODES_PER_DAY = 10;
const RESEND_PAUSE_MS = 30_000;

/** Codes for one from every network together: what it may cost, well past what one person asks for. */
const TOTAL_CODES_PER_HOUR = 20;
const TOTAL_CODES_PER_DAY = 40;

/** Codes typed for a number or email from one network, right or wrong, whichever code they were for. */
const TRIES = 15;
const TRIES_WINDOW_MS = 6 * HOUR_MS;
/** Tries for one in a day, over every network, that are worth a look. */
const TOTAL_TRIES_NOTED = 60;

/** The account a code is for: who, and everywhere the code goes. */
export interface CodeRecipient extends CodeAddresses {
  readonly id: string;
  /** The one address the code goes to and proves, of a demo its prospect opened (`SelfOpenedDemos`, D-442). */
  readonly proves?: ProvedAddress | null;
}

/** What a code is good for: the account, and for one that proves an address, that address alone. */
const subjectOf = ({ id, proves }: Pick<CodeRecipient, "id" | "proves">): string =>
  proves ? `${id}.${proves.phone ?? proves.email}` : id;

/**
 * The clients' one-time sign-in codes (D-147), shared by sign-in and activation.
 * - `allow` and `allowTry` apply the limits of the typed number or email before any lookup, so the answer is the same
 *   for one with no client, and nobody can use the limits to learn which have accounts. `allowAccount` holds an account
 *   to the same count whichever of its two addresses is typed (D-442). Every limit is counted for each network first, so
 *   that one caller cannot use up another's.
 * - `send` issues a code (its HMAC at rest, the previous one retired) and sends it to the mobile and the email on file.
 *   Where nothing can carry it yet (`CLIENT_OTP_SCREEN_ECHO`) it goes back for the screen to show.
 * - `verify` checks a typed code against the live one, burning it after five wrong tries.
 * - Everything fails closed: a limiter outage issues no code, and every refusal of a code reads the same.
 */
@Injectable()
export class ClientCodes implements OnModuleInit {
  constructor(
    @Inject(SIGN_IN_KEYS) private readonly keys: SignInKeys,
    @Inject(ENV) private readonly env: Env,
    private readonly tokens: AuthTokenService,
    private readonly messages: OneTimeCodeMessages,
    private readonly throttle: RateLimitStore,
    private readonly logger: AppLogger,
  ) {}

  /** A loud reminder at every production boot while a code may be shown on screen (D-147). */
  onModuleInit(): void {
    if (this.env.CLIENT_OTP_SCREEN_ECHO && this.env.NODE_ENV === "production") {
      this.logger.warn("auth.client_code_screen_echo_on", {
        note:
          "a client with no email, on a mobile no code can reach, is shown it on screen; turn " +
          "CLIENT_OTP_SCREEN_ECHO off before go-live",
      });
    }
  }

  /**
   * Refuses a code when this number or email had one too recently or too often (429), known or not. The caller's own
   * network is counted first and a request it refuses goes no further, so refused requests use up nothing of the total.
   */
  async allow(address: string): Promise<void> {
    const { here, total } = countedAs(hashOf(address));
    await this.pause(here);
    await this.within(here, CODES_PER_HOUR, CODES_PER_DAY);
    await this.pause(total);
    await this.within(total, TOTAL_CODES_PER_HOUR, TOTAL_CODES_PER_DAY);
  }

  /**
   * Counts a code typed for this number or email, before anybody looks whose it is: each code takes five tries of its
   * own, and this bounds the tries over one code after another. The right code counts too, since it is not known yet.
   */
  async allowTry(address: string): Promise<void> {
    const { here, total } = countedAs(hashOf(address));
    if ((await this.hits(`try:${here}`, TRIES_WINDOW_MS)) > TRIES) {
      throw errors.rateLimited(SIGN_IN_ERRORS.clientCodeTries);
    }
    // Noted and not refused: a stranger's tries never keep the address's owner out.
    if ((await this.hits(`try:${total}`, 24 * HOUR_MS)) === TOTAL_TRIES_NOTED) {
      this.logger.warn("auth.client_code_many_tries", { tries: TOTAL_TRIES_NOTED });
    }
  }

  /** Whether this account may have one more code; a no is not told to whoever asked, who would learn it exists. */
  async allowAccount(userId: string): Promise<boolean> {
    const { here, total } = countedAs(`account:${userId}`);
    const isAllowed =
      (await this.isWithin(here, CODES_PER_HOUR, CODES_PER_DAY)) &&
      (await this.isWithin(total, TOTAL_CODES_PER_HOUR, TOTAL_CODES_PER_DAY));
    if (!isAllowed) this.logger.warn("auth.client_code_account_limit", { userId });
    return isAllowed;
  }

  /** Issues a code and sends it to every address of this account; answers what the screen needs. */
  async send(recipient: CodeRecipient): Promise<ClientCodeSent> {
    const { otpKey } = this.keys;
    const code = generateOneTimeCode();
    await this.tokens.issueOneTimeCode(
      recipient.id,
      hashOneTimeCode(subjectOf(recipient), code, otpKey),
      ONE_TIME_CODE_TTL_MS,
    );
    const ways = await this.messages.send(code, recipient, {
      entityType: "user",
      id: recipient.id,
    });
    this.logger.info("auth.client_code_sent", { userId: recipient.id, ways: ways.join(",") });
    const answer = await this.nothingSent();
    return this.isShown(recipient, ways.length > 0) ? { ...answer, screenCode: code } : answer;
  }

  /** The answer for an address with no client: the same timings and ways, no code, nothing sent. */
  async nothingSent(): Promise<ClientCodeSent> {
    return {
      expiresInSeconds: ONE_TIME_CODE_TTL_MS / 1000,
      resendAfterSeconds: RESEND_PAUSE_MS / 1000,
      by: await this.messages.waysNow(),
    };
  }

  /** Whether a code may go back to the screen at all (`CLIENT_OTP_SCREEN_ECHO`, temporary, D-147). */
  showsOnScreen(): boolean {
    return this.env.CLIENT_OTP_SCREEN_ECHO;
  }

  /**
   * Accepts the account's live code once. Each try is reserved atomically before the comparison, so
   * guesses sent at once share the five tries; the fifth wrong one burns the code; a right one is spent
   * atomically, so two racing requests with it cannot both pass. Every refusal is the same message.
   */
  async verify(recipient: Pick<CodeRecipient, "id" | "proves">, code: string): Promise<void> {
    const { otpKey } = this.keys;
    const refused = errors.unauthenticated(SIGN_IN_ERRORS.invalidClientCode);
    const live = await this.tokens.findLiveOneTimeCode(recipient.id);
    if (!live || !(await this.tokens.claimAttempt(live.id))) throw refused;
    if (!oneTimeCodeMatches(subjectOf(recipient), code, live.tokenHash, otpKey)) {
      await this.tokens.burnIfSpent(live.id);
      throw refused;
    }
    if (!(await this.tokens.markUsedIfLive(live.id))) throw refused;
  }

  private async pause(key: string): Promise<void> {
    if ((await this.hits(`pause:${key}`, RESEND_PAUSE_MS)) > 1) {
      throw errors.rateLimited(SIGN_IN_ERRORS.clientCodeTooSoon);
    }
  }

  private async within(key: string, perHour: number, perDay: number): Promise<void> {
    if (!(await this.isWithin(key, perHour, perDay))) {
      throw errors.rateLimited(SIGN_IN_ERRORS.clientCodeLimit);
    }
  }

  /**
   * On the production server only a code that nothing could carry, for an account with no email at all (D-442): never one
   * whose email AMPM stopped writing to, and never one that is to prove an address.
   */
  private isShown({ email, proves }: CodeRecipient, wasSent: boolean): boolean {
    if (!this.showsOnScreen()) return false;
    return this.env.NODE_ENV !== "production" || !(wasSent || email || proves);
  }

  /** The hour first: one it refuses uses up nothing of the day. */
  private async isWithin(key: string, perHour: number, perDay: number): Promise<boolean> {
    if ((await this.hits(`hour:${key}`, HOUR_MS)) > perHour) return false;
    return (await this.hits(`day:${key}`, 24 * HOUR_MS)) <= perDay;
  }

  /**
   * Counts a hit in a window. Unlike the staff throttle, which sits behind a password, a limiter outage
   * fails closed here: the code is the client's only credential, so none is issued uncounted (503).
   */
  private async hits(key: string, windowMs: number): Promise<number> {
    try {
      return (await this.throttle.hit(`auth:client_code:${key}`, windowMs)).count;
    } catch {
      this.logger.warn("auth.client_code_throttle_unavailable", {});
      throw errors.unavailable(SIGN_IN_ERRORS.clientCodesUnavailable);
    }
  }
}

/** A number or email as the counts keep it: never the address itself. */
const hashOf = (address: string): string => createHash("sha256").update(address).digest("hex");

/** What an address or an account is counted under: from the caller's network, and from every network together. */
function countedAs(subject: string): { readonly here: string; readonly total: string } {
  return { here: `${subject}:${clientKey(requestContext.get()?.ip)}`, total: subject };
}
