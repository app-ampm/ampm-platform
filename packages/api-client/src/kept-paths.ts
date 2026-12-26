import { GUESTS_FEATURE, taskDetail, type MeResponse } from "@ampm/core";

import { isFeatureOn } from "./features";
import { WEDDINGS_PATH } from "./hooks/wedding-keys";
import { staffAccessFor } from "./staff-access";

/*
 * What of a wedding a phone keeps (D-412), by the address it is read at. An address that is not here is never kept:
 * prices, budgets, approvals, talks and documents need a signal.
 */

/** Where the phone asks which weddings it keeps now. */
export const KEPT_WEDDINGS_PATH = "/day-phone/weddings";

interface Part {
  /** Under the wedding's own address; `""` is the wedding itself. */
  readonly part: string;
  /** The right its route asks for, so that a phone never asks for what it would be refused. */
  readonly key: string;
  readonly isOfGuests?: boolean;
}

const WEDDING_PARTS = [
  { part: "", key: "projects.wedding_projects.read" },
  { part: "/functions", key: "functions.functions.read" },
  { part: "/readiness", key: "functions.readiness_checklist_items.read" },
  { part: "/run-of-show", key: "functions.run_show_items.read" },
  { part: "/incidents", key: "tasks.incidents.read" },
  { part: "/roster", key: "tasks.staff_assignments.read" },
  { part: "/production", key: "vendors.artist_bookings.read" },
  { part: "/travel", key: "rooms.travel_segments.read", isOfGuests: true },
  { part: "/cars", key: "rooms.vehicles_transfers_passengers.read", isOfGuests: true },
] as const satisfies readonly Part[];
export type KeptPart = (typeof WEDDING_PARTS)[number]["part"];

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const OF_A_WEDDING = new RegExp(`^${WEDDINGS_PATH}/(${UUID})(/[a-z-]+)?$`);
const ARRIVALS = new RegExp(`^${WEDDINGS_PATH}/(${UUID})/travel/arrivals\\?date=[\\d-]{10}$`);
const ONE_TASK = new RegExp(`^/tasks/${UUID}$`);

/** The address of one part of a wedding. */
export const keptPath = (projectId: string, part: KeptPart): string =>
  `${WEDDINGS_PATH}/${projectId}${part}`;

/**
 * The parts of a wedding this person's phone asks for ahead, so that a page nobody opened yet is there too.
 *
 * @example
 * keptPartsFor(me).map((part) => keptPath(wedding.id, part));
 */
export function keptPartsFor(me: MeResponse): readonly KeptPart[] {
  const { holds } = staffAccessFor(me);
  const hasGuests = isFeatureOn(me, GUESTS_FEATURE);
  return WEDDING_PARTS.filter(
    (each) => holds(each.key) && (hasGuests || !("isOfGuests" in each)),
  ).map(({ part }) => part);
}

/** Whether an address is one task's, which says in its answer which wedding it is of. */
export const isOneTask = (path: string): boolean => ONE_TASK.test(path);

/** The wedding an address is under, where it is one a phone may keep; null for every other address. */
export function weddingAt(path: string): string | null {
  const [, projectId, part = ""] = OF_A_WEDDING.exec(path) ?? [];
  if (projectId === undefined) return ARRIVALS.exec(path)?.[1] ?? null;
  return WEDDING_PARTS.some((each) => each.part === part) ? projectId : null;
}

/** The wedding an answer is of, a task's too; null where it is of none, or not one to keep. */
export function weddingOf(path: string, data: unknown): string | null {
  if (!isOneTask(path)) return weddingAt(path);
  return taskDetail.safeParse(data).data?.wedding?.id ?? null;
}
