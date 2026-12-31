import { Inject, Injectable } from "@nestjs/common";

import { Prisma } from "../../../generated/prisma/client.js";
import { destinationHashes } from "../../../identity/destination-hash.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../../../identity/sign-in-keys.js";
import { MASKED_TEXT, maskJson, type MaskTarget } from "./hotel-intake-mask.rules.js";

/** The person to mask: their row's ids and the details masking clears. */
export interface PersonToMask extends MaskTarget {
  readonly id: string;
  readonly requestId: string;
  /** When staff removed them already; masking removes them otherwise, in the same write (a CHECK). */
  readonly removedAt: Date | null;
}

/** How many of a contributor's other rows masking cleared. */
export interface MaskCounts {
  readonly challenges: number;
  readonly consents: number;
  readonly corrections: number;
  readonly changes: number;
}

/** A change-log image as Prisma writes it back: a value, or the database's null. */
function jsonInput(value: Prisma.JsonValue): Prisma.InputJsonValue | typeof Prisma.DbNull {
  return value === null ? Prisma.DbNull : value;
}

/**
 * The writes of masking a contributor (Slice 14c, D-201; plan decision 20), all in the caller's
 * transaction: their codes (and every other code asked for the same mobile on the request, retired if
 * still open) lose the claim, address and browser; their consents lose the address; their corrections'
 * messages become "[masked]"; the request's change log loses their name and mobile; and their row is
 * emptied, marked masked and removed. Audit images and `audit_events.ip_address` are out of reach
 * (append-only), as the plan records.
 */
@Injectable()
export class HotelIntakeMaskRepository {
  constructor(@Inject(SIGN_IN_KEYS) private readonly keys: Pick<SignInKeys, "hotelFormAddress">) {}

  async mask(
    person: PersonToMask,
    by: string,
    at: Date,
    tx: Prisma.TransactionClient,
  ): Promise<MaskCounts> {
    const challenges = await this.clearChallenges(person, at, tx);
    const consents = await tx.hotelInfoRequestConsent.updateMany({
      where: { personId: person.id, ipAddress: { not: null } },
      data: { ipAddress: null, updatedBy: by },
    });
    const corrections = await tx.hotelInfoRequestCorrection.updateMany({
      where: { personId: person.id, message: { not: MASKED_TEXT } },
      data: { message: MASKED_TEXT, updatedBy: by },
    });
    const changes = await this.maskChanges(person, tx);
    const removal = person.removedAt ? {} : { removedAt: at, removedBy: by };
    await tx.hotelInfoRequestPerson.update({
      where: { id: person.id },
      data: {
        fullName: "",
        designation: "",
        phone: "",
        maskedAt: at,
        maskedBy: by,
        updatedBy: by,
        ...removal,
      },
      select: { id: true },
    });
    return {
      challenges,
      consents: consents.count,
      corrections: corrections.count,
      changes,
    };
  }

  /**
   * The person's codes, and any other code asked for the same mobile on the request (known by its hash):
   * the claim, address and browser cleared, an open one retired, and their sessions ended.
   */
  private async clearChallenges(
    person: PersonToMask,
    at: Date,
    tx: Prisma.TransactionClient,
  ): Promise<number> {
    const own = await tx.hotelInfoRequestChallenge.findMany({
      where: { personId: person.id },
      select: { destinationHash: true },
    });
    // A code asked for before the key was changed stands under the older key's hash (D-480).
    const ofMobile = destinationHashes(person.phone, this.keys.hotelFormAddress);
    const hashes = [...new Set([...own.map((row) => row.destinationHash), ...ofMobile])];
    const mine = {
      requestId: person.requestId,
      OR: [{ personId: person.id }, { destinationHash: { in: hashes } }],
    };
    const cleared = await tx.hotelInfoRequestChallenge.updateMany({
      where: mine,
      data: {
        claimedFullName: null,
        claimedDesignation: null,
        claimedPhone: null,
        claimedNoticeVersion: null,
        ipAddress: null,
        userAgent: null,
      },
    });
    // Retired only once its claim is gone, as a CHECK requires of a retired code.
    await tx.hotelInfoRequestChallenge.updateMany({
      where: { ...mine, usedAt: null, retiredAt: null },
      data: { retiredAt: at },
    });
    await tx.hotelInfoRequestChallenge.updateMany({
      where: { ...mine, sessionTokenHash: { not: null }, sessionEndedAt: null },
      data: { sessionEndedAt: at },
    });
    return cleared.count;
  }

  /** The request's change-log rows whose images carried the name or mobile, rewritten without them. */
  private async maskChanges(person: PersonToMask, tx: Prisma.TransactionClient): Promise<number> {
    const rows = await tx.hotelInfoRequestChange.findMany({
      where: { requestId: person.requestId },
      select: { id: true, beforeJson: true, afterJson: true },
    });
    let changed = 0;
    for (const row of rows) {
      const before = maskJson(row.beforeJson, person);
      const after = maskJson(row.afterJson, person);
      if (before === row.beforeJson && after === row.afterJson) continue;
      await tx.hotelInfoRequestChange.update({
        where: { id: row.id },
        data: { beforeJson: jsonInput(before), afterJson: jsonInput(after) },
        select: { id: true },
      });
      changed += 1;
    }
    return changed;
  }
}
