import type { WeddingDetailsRequest, WeddingDetailsView } from "@ampm/core";

import { withCoupleNaming } from "./account-patches.js";
import type { LeadWedding, WeddingPatch, WeddingRow } from "./portal-wedding.repository.js";

const day = (date: Date | null): string | null => date?.toISOString().slice(0, 10) ?? null;
const asDate = (iso: string | null): Date | null => (iso ? new Date(`${iso}T00:00:00.000Z`) : null);

/**
 * The client's wedding details (D-218). Once confirmed they are the account's own; before that, an
 * empty one is filled from the enquiry the account came from, so the client checks what AMPM knows.
 */
export function toWeddingView(row: WeddingRow, lead: LeadWedding | null): WeddingDetailsView {
  const fill = row.weddingDetailsAt === null ? lead : null;
  return {
    brideName: row.brideName,
    groomName: row.groomName,
    preferredLocations: row.preferredLocations ?? fill?.destinationText ?? null,
    tentativeDateFrom: day(row.tentativeDateFrom ?? fill?.tentativeDateFrom ?? null),
    tentativeDateTo: day(row.tentativeDateTo ?? fill?.tentativeDateTo ?? null),
    contactPreference: row.contactPreference ?? fill?.contactPreference ?? null,
    confirmedAt: row.weddingDetailsAt?.toISOString() ?? null,
  };
}

/**
 * The patch a confirmation writes: every detail as sent, the couple naming the account ("Bride &
 * Groom", D-158), and the moment it was confirmed. Keys that would not change are left out, so the
 * audit holds exactly what changed.
 */
export function toWeddingPatch(
  current: WeddingRow,
  request: WeddingDetailsRequest,
  now: Date,
): WeddingPatch {
  const named = withCoupleNaming(current, {
    brideName: request.brideName,
    groomName: request.groomName,
  });
  const next: Record<string, unknown> = {
    ...named,
    preferredLocations: request.preferredLocations,
    tentativeDateFrom: asDate(request.tentativeDateFrom),
    tentativeDateTo: asDate(request.tentativeDateTo),
    contactPreference: request.contactPreference,
  };
  const was = new Map<string, unknown>(Object.entries(current));
  const changed = Object.entries(next).filter(([key, value]) => !same(was.get(key), value));
  return { ...Object.fromEntries(changed), weddingDetailsAt: now };
}

function same(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  return (a ?? null) === (b ?? null);
}
