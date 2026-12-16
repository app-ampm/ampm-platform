import { HOTEL_INTAKE_RETENTION_MONTHS, type HotelIntakeRetentionCategory } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";

/**
 * The moment a category's period ends for something that started then: `now` less the category's months,
 * by the calendar in UTC (the 31st of a short month falls back to its last day).
 *
 * @example
 * retentionCutoff("merged_contributors", new Date("2028-12-16T00:00:00Z")); // 2026-12-16T00:00:00Z
 */
export function retentionCutoff(category: HotelIntakeRetentionCategory, now: Date): Date {
  const months = HOTEL_INTAKE_RETENTION_MONTHS[category];
  const cutoff = new Date(now.getTime());
  const day = cutoff.getUTCDate();
  cutoff.setUTCDate(1);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - months);
  const lastDay = new Date(
    Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth() + 1, 0),
  ).getUTCDate();
  cutoff.setUTCDate(Math.min(day, lastDay));
  return cutoff;
}

/** A person whose details are still held. */
export const UNMASKED_PERSON = { maskedAt: null, deletedAt: null } as const;

/** A file a request still owns: stored as a document or photo, never filed on the hotel, not purged. */
export const OWNED_FILE: Prisma.HotelInfoRequestFileWhereInput = {
  deletedAt: null,
  adoptedAt: null,
  OR: [{ documentId: { not: null } }, { mediaId: { not: null } }],
};

/** A code older than the cutoff that still holds an address, a browser or a claim. */
export function tracedChallenge(cutoff: Date): Prisma.HotelInfoRequestChallengeWhereInput {
  return {
    createdAt: { lte: cutoff },
    OR: [
      { ipAddress: { not: null } },
      { userAgent: { not: null } },
      { claimedPhone: { not: null } },
    ],
  };
}

/** A consent older than the cutoff that still holds an address. */
export function tracedConsent(cutoff: Date): Prisma.HotelInfoRequestConsentWhereInput {
  return { recordedAt: { lte: cutoff }, ipAddress: { not: null } };
}

/** The files a category purges on a request: all it owns once closed; those a merge declined. */
export function purgedFiles(
  category: HotelIntakeRetentionCategory,
  cutoff: Date,
): Prisma.HotelInfoRequestFileWhereInput | null {
  if (category === "closed_requests") return OWNED_FILE;
  if (category === "declined_files") {
    return { ...OWNED_FILE, declinedAt: { lte: cutoff } };
  }
  return null;
}

/** Whether a category masks the request's people. */
export function masksPeople(category: HotelIntakeRetentionCategory): boolean {
  return (
    category === "expired_people" ||
    category === "closed_requests" ||
    category === "merged_contributors"
  );
}

/**
 * The requests a category reaches at a cutoff (plan decision 20): those still holding what the category
 * clears, once its period has run from the moment it names.
 */
export function retentionWhere(
  category: HotelIntakeRetentionCategory,
  cutoff: Date,
): Prisma.HotelInfoRequestWhereInput {
  const people = { people: { some: UNMASKED_PERSON } };
  switch (category) {
    case "traces":
      return {
        OR: [
          { challenges: { some: tracedChallenge(cutoff) } },
          { people: { some: { consents: { some: tracedConsent(cutoff) } } } },
        ],
      };
    case "expired_people":
      return { status: "open", submittedAt: null, expiresAt: { lte: cutoff }, ...people };
    case "closed_requests":
      return {
        status: { in: ["rejected", "revoked"] },
        OR: [{ rejectedAt: { lte: cutoff } }, { revokedAt: { lte: cutoff } }],
        AND: [{ OR: [people, { files: { some: OWNED_FILE } }] }],
      };
    case "declined_files":
      return { files: { some: { ...OWNED_FILE, declinedAt: { lte: cutoff } } } };
    case "merged_contributors":
      return { status: "merged", mergedAt: { lte: cutoff }, ...people };
  }
}

/** The moment a request's period ran from, for the candidate's "since". */
export function retentionSince(
  category: HotelIntakeRetentionCategory,
  request: {
    readonly createdAt: Date;
    readonly expiresAt: Date;
    readonly rejectedAt: Date | null;
    readonly revokedAt: Date | null;
    readonly mergedAt: Date | null;
  },
): Date {
  if (category === "expired_people") return request.expiresAt;
  if (category === "closed_requests") {
    return request.rejectedAt ?? request.revokedAt ?? request.createdAt;
  }
  if (category === "declined_files" || category === "merged_contributors") {
    return request.mergedAt ?? request.createdAt;
  }
  return request.createdAt;
}
