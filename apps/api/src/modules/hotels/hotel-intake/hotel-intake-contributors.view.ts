import type { HotelIntakeContributor, HotelIntakeContributorExport } from "@ampm/core";

import { removalRequestedAtOf } from "../hotel-info-request-removal.js";
import {
  contributorHotelName,
  type ContributorRow,
  type HotelIntakeContributorsRepository,
} from "./hotel-intake-contributors.repository.js";

type Holdings = Awaited<ReturnType<HotelIntakeContributorsRepository["holdings"]>>;

const iso = (at: Date | null): string | null => (at ? at.toISOString() : null);

/**
 * A contributor as the Super Admin's tool shows them (core `hotelIntakeContributor`).
 *
 * @example
 * contributorView(await repo.find(id)); // { id, reference, hotelName, fullName, … }
 */
export function contributorView(row: ContributorRow): HotelIntakeContributor {
  return {
    id: row.id,
    requestId: row.requestId,
    reference: row.request.reference,
    hotelName: contributorHotelName(row),
    requestStatus: row.request.status,
    isTest: row.request.isTest,
    fullName: row.fullName,
    designation: row.designation,
    phone: row.phone,
    codeEnteredAt: row.codeEnteredAt.toISOString(),
    lastSeenAt: iso(row.lastSeenAt),
    removalRequestedAt: removalRequestedAtOf(row),
    removedAt: iso(row.removedAt),
    maskedAt: iso(row.maskedAt),
  };
}

/**
 * Everything AMPM holds about one contributor (core `hotelIntakeContributorExport`): never a code's or a
 * session's hash.
 */
export function contributorExport(
  row: ContributorRow,
  holdings: Holdings,
  at: Date,
): HotelIntakeContributorExport {
  return {
    exportedAt: at.toISOString(),
    contributor: {
      ...contributorView(row),
      phoneVerifiedAt: iso(row.phoneVerifiedAt),
      codeDelivery: row.codeDelivery,
    },
    consents: holdings.consents.map((consent) => ({
      kind: consent.kind,
      textVersion: consent.textVersion,
      granted: consent.granted,
      recordedAt: consent.recordedAt.toISOString(),
      ipAddress: consent.ipAddress,
      withdrawnAt: iso(consent.withdrawnAt),
      withdrawalSource: consent.withdrawalSource,
    })),
    challenges: holdings.challenges.map((challenge) => ({
      createdAt: challenge.createdAt.toISOString(),
      delivery: challenge.delivery,
      usedAt: iso(challenge.usedAt),
      sessionStartedAt: iso(challenge.sessionStartedAt),
      sessionEndedAt: iso(challenge.sessionEndedAt),
      ipAddress: challenge.ipAddress,
      userAgent: challenge.userAgent,
    })),
    corrections: holdings.corrections.map((correction) => ({
      createdAt: correction.createdAt.toISOString(),
      message: correction.message,
    })),
    events: holdings.events.map((event) => ({
      eventType: event.eventType,
      occurredAt: event.occurredAt.toISOString(),
    })),
  };
}
