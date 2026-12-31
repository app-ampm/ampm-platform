import { indiaDay } from "@ampm/core";

import { storedDay } from "../../../db/stored-times.js";
import type { SecretBox } from "../../../identity/secret-box.js";
import type { SignInKeys } from "../../../identity/sign-in-keys.js";
import { guestLinkKey } from "../../guests/links/guest-link-secret.js";
import type { SealedColumn, SealedRowsRepository } from "./sealed-rows.repository.js";

/** What still hangs on a key that is no longer in use. */
export type OlderKey = {
  readonly number: number;
  /** Whether it is in the settings still. Without it the codes counted here open nothing. */
  readonly isAtHand: boolean;
  readonly recoveryCodes: number;
  readonly guestLinks: number;
};

/** What one run did, and where the keys stand after it. Numbers alone: recorded on `job_runs`. */
export type KeysStanding = {
  readonly keyInUse: number;
  readonly authenticators: number;
  readonly providerKeys: number;
  /** Sealed with a key that is not at hand, or damaged: nobody can open them. */
  readonly unreadable: number;
  readonly olderKeys: readonly OlderKey[];
};

/** The tally of one column. */
interface Sealed {
  readonly again: number;
  readonly unreadable: number;
}

/**
 * Moves everything the encryption key sealed to the key in use (D-480), and says what can't be moved: a recovery code is
 * only known by its hash, and a guest's link is worked out from the key it was made with. While either is left, that key
 * stays at hand. What is sealed for a day at most (the words of a sent message, the ticket of a guest's code) is left to
 * run out.
 *
 * It does nothing twice, and nothing at all while the key was never changed. It never logs or answers a value.
 *
 * @example
 * const standing = await new SealAgain(new SealedRowsRepository(prisma), keys).run();
 */
export class SealAgain {
  constructor(
    private readonly rows: SealedRowsRepository,
    private readonly keys: SignInKeys,
  ) {}

  async run(now: Date = new Date()): Promise<KeysStanding> {
    const authenticators = await this.sealAll(this.rows.authenticators, this.keys.box);
    const enrolments = await this.sealAll(this.rows.enrolments, this.keys.box);
    const providerKeys = await this.sealAll(this.rows.providerKeys, this.keys.providerKeys);
    return {
      keyInUse: this.keys.box.number,
      authenticators: authenticators.again + enrolments.again,
      providerKeys: providerKeys.again,
      unreadable: authenticators.unreadable + enrolments.unreadable + providerKeys.unreadable,
      olderKeys: await this.olderKeys(now),
    };
  }

  private async sealAll(column: SealedColumn, box: SecretBox): Promise<Sealed> {
    let again = 0;
    let unreadable = 0;
    for (const row of await column.without(box.mark)) {
      const plain = openedOrNull(box, row.sealed);
      if (plain === null) unreadable += 1;
      else if (await column.replace(row, box.seal(plain))) again += 1;
    }
    return { again, unreadable };
  }

  /** The keys before this one that are at hand, and any other that codes still stand under. */
  private async olderKeys(now: Date): Promise<readonly OlderKey[]> {
    const { recoveryKey, guestLinks } = this.keys;
    const codes = new Map(
      (await this.rows.codesNotOf(recoveryKey.number)).map((of) => [of.number, of.codes]),
    );
    const atHand = guestLinks.all.map(({ number }) => number).slice(1);
    const links = new Map<number, number>();
    if (atHand.length > 0) {
      for await (const some of this.rows.links(storedDay(indiaDay(now)))) {
        for (const link of some) {
          const number = guestLinkKey(link, guestLinks);
          if (number !== null) links.set(number, (links.get(number) ?? 0) + 1);
        }
      }
    }
    return [...new Set([...atHand, ...codes.keys()])]
      .sort((one, other) => one - other)
      .map((number) => ({
        number,
        isAtHand: atHand.includes(number),
        recoveryCodes: codes.get(number) ?? 0,
        guestLinks: links.get(number) ?? 0,
      }));
  }
}

/** What was sealed; null when it can't be opened. */
function openedOrNull(box: SecretBox, sealed: string): string | null {
  try {
    return box.open(sealed);
  } catch {
    return null;
  }
}
