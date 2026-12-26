import { GUESTS_FEATURE, taskDetail, type MeResponse } from "@ampm/core";

import { isFeatureOn } from "./features";
import { WEDDINGS_PATH } from "./hooks/wedding-keys";
import { ownWeddingAt, OWN_WEDDINGS_PATH } from "./kept-own-paths";
import { staffAccessFor } from "./staff-access";

/*
 * What of a wedding a phone of the team's keeps (D-412), by the address it is read at. An address that is not here, or
 * among the family's (`kept-own-paths.ts`), is never kept: prices, budgets, approvals, talks and documents need a signal.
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
  { part: "/check-ins", key: "guests.function_check_ins.read", isOfGuests: true },
  { part: "/check-in-list", key: "guests.function_check_ins.read", isOfGuests: true },
  { part: "/travel", key: "rooms.travel_segments.read", isOfGuests: true },
  { part: "/cars", key: "rooms.vehicles_transfers_passengers.read", isOfGuests: true },
] as const satisfies readonly Part[];
export type KeptPart = (typeof WEDDING_PARTS)[number]["part"];

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const OF_A_WEDDING = new RegExp(`^${WEDDINGS_PATH}/(${UUID})(/[a-z-]+)?$`);
const ARRIVALS = new RegExp(`^${WEDDINGS_PATH}/(${UUID})/travel/arrivals\\?date=[\\d-]{10}$`);
const ONE_FUNCTION = new RegExp(`^(${WEDDINGS_PATH}/(${UUID})/functions)/(${UUID})(/programme)?$`);
const A_WEDDING = new RegExp(`^(?:${WEDDINGS_PATH}|${OWN_WEDDINGS_PATH})/${UUID}$`);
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

/** Whether they read what happens at a function, line by line. */
export const readsProgrammes = (me: MeResponse): boolean =>
  staffAccessFor(me).holds("functions.programme_items.read");

/** The address of what happens at one function. */
export const programmePath = (projectId: string, functionId: string): string =>
  `${keptPath(projectId, "/functions")}/${functionId}/programme`;

/**
 * Every address under a wedding that is this person's to keep, as patterns with a `*` for what differs: its parts, and
 * what is read under two of them.
 *
 * @example
 * keptUnder(wedding.id, me); // ["/projects-admin/weddings/0192…", "/projects-admin/weddings/0192…/functions", …]
 */
export function keptUnder(projectId: string, me: MeResponse): readonly string[] {
  return keptPartsFor(me).flatMap((part) => {
    const path = keptPath(projectId, part);
    if (part === "/travel") return [path, `${path}/arrivals*`];
    return part === "/functions" && readsProgrammes(me)
      ? [path, programmePath(projectId, "*")]
      : [path];
  });
}

/** Where one function is among those of its wedding: it is read from the list, never kept twice. */
export function oneFunctionAt(
  path: string,
): { readonly listPath: string; readonly functionId: string } | null {
  const [, listPath, , functionId, programme] = ONE_FUNCTION.exec(path) ?? [];
  if (listPath === undefined || functionId === undefined || programme !== undefined) return null;
  return { listPath, functionId };
}

/** Whether an address is one task's, which says in its answer which wedding it is of. */
export const isOneTask = (path: string): boolean => ONE_TASK.test(path);

/** Whether an address is a wedding's own: once that is refused, nothing under it may be kept any more. */
export const isAWedding = (path: string): boolean => A_WEDDING.test(path);

/** The wedding an address is under, where it is one a phone may keep; null for every other address. */
export const weddingAt = (path: string): string | null => teamWeddingAt(path) ?? ownWeddingAt(path);

function teamWeddingAt(path: string): string | null {
  const [, projectId, part = ""] = OF_A_WEDDING.exec(path) ?? [];
  if (projectId === undefined) {
    return ARRIVALS.exec(path)?.[1] ?? ONE_FUNCTION.exec(path)?.[2] ?? null;
  }
  return WEDDING_PARTS.some((each) => each.part === part) ? projectId : null;
}

/** The wedding an answer is of, a task's too; null where it is of none, or not one to keep. */
export function weddingOf(path: string, data: unknown): string | null {
  if (!isOneTask(path)) return weddingAt(path);
  return taskDetail.safeParse(data).data?.wedding?.id ?? null;
}
