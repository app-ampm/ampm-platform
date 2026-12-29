import { Inject, Injectable } from "@nestjs/common";
import { errors, RSVP_ERRORS } from "@ampm/core";

import { AppLogger } from "../../../common/logger.service.js";
import { clientKey } from "../../../common/rate-limit/client-key.js";
import { RateLimitStore, type RateLimitHit } from "../../../common/rate-limit/rate-limit.store.js";
import { hashDestination } from "../../../identity/destination-hash.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * How often somebody may say who they are (D-364), beyond the route's own limit for their network. One link may be the
 * whole wedding's, so it takes twice the largest guest list in an hour (R14, AC-34.2, D-397): a try needs the name and
 * the number of one person together, so what stops a guesser is the limit on the number and on the network.
 */
export const RSVP_FIND_LIMITS = {
  networkPerDay: 500,
  phonePerHour: 10,
  phonePerDay: 30,
  linkPerHour: 3000,
} as const;

/** How often one code may be typed, right or wrong. */
export const RSVP_CODE_TRIES = 5;

/** How often a household may write to the RSVP team (D-365). */
export const RSVP_ASK_LIMITS = { householdPerHour: 10, householdPerDay: 30 } as const;

/** Who is asking: from which network, by which link, with which number. */
export interface RsvpAsker {
  readonly ip: string | null;
  readonly linkId: string;
  readonly phone: string;
}

interface Window {
  readonly key: string;
  readonly windowMs: number;
  readonly limit: number;
}

/**
 * What stands between a wedding's link and somebody trying names and numbers on it. A number is kept as its keyed
 * hash, never itself. A store that cannot count answers 503, and nothing is looked up.
 */
@Injectable()
export class RsvpLimits {
  constructor(
    private readonly store: RateLimitStore,
    private readonly logger: AppLogger,
    @Inject(SIGN_IN_KEYS) private readonly keys: SignInKeys,
  ) {}

  /** Counts one try at saying who somebody is. */
  async allowFind({ ip, linkId, phone }: RsvpAsker): Promise<void> {
    // By the link too, so nobody can use a number up for its owner at another wedding.
    const number = `rsvp:phone:${linkId}:${hashDestination(phone, this.keys.guestLinks)}`;
    const { networkPerDay, phonePerHour, phonePerDay, linkPerHour } = RSVP_FIND_LIMITS;
    const windows: Window[] = [
      { key: `rsvp:network:day:${clientKey(ip)}`, windowMs: DAY_MS, limit: networkPerDay },
      { key: `${number}:hour`, windowMs: HOUR_MS, limit: phonePerHour },
      { key: `${number}:day`, windowMs: DAY_MS, limit: phonePerDay },
      { key: `rsvp:link:${linkId}:hour`, windowMs: HOUR_MS, limit: linkPerHour },
    ];
    await this.spend(windows);
  }

  /** Counts one try at a code; false once it has had them all. The network's own limit is the route's. */
  async allowCodeTry(codeId: string, windowMs: number): Promise<boolean> {
    return (await this.count(`rsvp:code:${codeId}:tries`, windowMs)).count <= RSVP_CODE_TRIES;
  }

  /** Uses a code up; false when it was already. */
  async spendCode(codeId: string, windowMs: number): Promise<boolean> {
    return (await this.count(`rsvp:code:${codeId}:used`, windowMs)).count === 1;
  }

  /** Counts one message of a household's to the team. */
  async allowAsk({
    ip,
    householdId,
  }: Pick<RsvpAsker, "ip"> & { householdId: string }): Promise<void> {
    const household = `rsvp:ask:${householdId}`;
    const { householdPerHour, householdPerDay } = RSVP_ASK_LIMITS;
    // The household's own first: once it has asked too often, it uses up nothing of the others on its network.
    await this.spend([
      { key: `${household}:hour`, windowMs: HOUR_MS, limit: householdPerHour },
      { key: `${household}:day`, windowMs: DAY_MS, limit: householdPerDay },
      {
        key: `rsvp:ask:network:day:${clientKey(ip)}`,
        windowMs: DAY_MS,
        limit: RSVP_FIND_LIMITS.networkPerDay,
      },
    ]);
  }

  /** Counts one more in each window; the first that is full refuses it, and the later ones are not spent. */
  private async spend(windows: readonly Window[]): Promise<void> {
    for (const { key, windowMs, limit } of windows) {
      const { count, resetMs } = await this.count(key, windowMs);
      if (count > limit) throw errors.rateLimited(RSVP_ERRORS.tooMany, Math.ceil(resetMs / 1000));
    }
  }

  private async count(key: string, windowMs: number): Promise<RateLimitHit> {
    try {
      return await this.store.hit(key, windowMs);
    } catch {
      this.logger.warn("rsvp.limits_unavailable", {});
      throw errors.unavailable(RSVP_ERRORS.unavailable);
    }
  }
}
