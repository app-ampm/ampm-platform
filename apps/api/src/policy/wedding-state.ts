import type { Prisma, WeddingProjectStatus } from "../generated/prisma/client.js";

/** A wedding as its family's access is worked out: where it stands, and when their window ends. */
export interface WeddingState {
  readonly status: WeddingProjectStatus;
  /** Set when it closes: the family reads it until then (Q23). */
  readonly clientAccessUntil: Date | null;
  readonly archivedAt: Date | null;
}

/** What a wedding opens for its family, as the entitlement engine reads it (permission-matrix §3). */
export type WeddingAccess = "none" | "active" | "on_hold" | "closed_in_window" | "archived";

/** The more a wedding opens, the later it stands. */
const LEAST_TO_MOST: readonly WeddingAccess[] = [
  "none",
  "archived",
  "closed_in_window",
  "on_hold",
  "active",
];

/**
 * What one wedding opens for its family at `now` (§3 lines 99 to 102). A closed wedding with no end to its
 * window opens nothing: the end is set as it closes, so one without it is not known to be open.
 *
 * @example
 * weddingAccess({ status: "on_hold", clientAccessUntil: null, archivedAt: null }, now); // "on_hold"
 */
export function weddingAccess(wedding: WeddingState, now: Date): WeddingAccess {
  if (wedding.archivedAt !== null) return "archived";
  if (wedding.status === "on_hold") return "on_hold";
  if (wedding.status !== "closed") return "active";
  const { clientAccessUntil: until } = wedding;
  return until !== null && until > now ? "closed_in_window" : "archived";
}

/**
 * The weddings a person of the family still reads at `now`, as a query: those they are on that
 * `weddingAccess` answers anything but "archived" for. The two say one rule, so change them together.
 *
 * @example
 * prisma.weddingProject.findMany({ where: familyWeddingsWhere(userId, new Date()) });
 */
export function familyWeddingsWhere(userId: string, now: Date): Prisma.WeddingProjectWhereInput {
  return {
    deletedAt: null,
    archivedAt: null,
    members: { some: { userId, status: "active", deletedAt: null } },
    OR: [{ status: { not: "closed" } }, { clientAccessUntil: { gt: now } }],
  };
}

/**
 * The one state §3 scores for a person on several weddings: the most open of them (D-307), so a hold on one
 * never closes the menus of the other. Each wedding's own records still follow that wedding
 * (`ClientWeddingGate`). None at all, "none".
 *
 * @example
 * effectiveWedding([held, planned], now); // "active"
 */
export function effectiveWedding(weddings: readonly WeddingState[], now: Date): WeddingAccess {
  const open = weddings.map((wedding) => LEAST_TO_MOST.indexOf(weddingAccess(wedding, now)));
  return LEAST_TO_MOST[Math.max(0, ...open)] ?? "none";
}

/**
 * When the answer above can next change by itself: the soonest end of a closed wedding's window. What was
 * worked out from these weddings is not kept past it.
 *
 * @example
 * nextWindowEnd([{ status: "closed", clientAccessUntil: tonight, archivedAt: null }], now); // tonight
 */
export function nextWindowEnd(weddings: readonly WeddingState[], now: Date): Date | null {
  const ends = weddings
    .filter((wedding) => weddingAccess(wedding, now) === "closed_in_window")
    .flatMap(({ clientAccessUntil }) => (clientAccessUntil ? [clientAccessUntil.getTime()] : []));
  return ends.length === 0 ? null : new Date(Math.min(...ends));
}
