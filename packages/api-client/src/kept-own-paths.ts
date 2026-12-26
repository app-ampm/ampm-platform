import { GUESTS_FEATURE, type MeResponse } from "@ampm/core";

import { isFeatureOn } from "./features";

/*
 * What of a wedding its own family's phone keeps (D-417), by the address it is read at. An address that is not here is
 * never kept: the budget, payments, approvals, designs, talks and the households need a signal.
 */

/** Where a family's phone asks which weddings it keeps now. */
export const KEPT_OWN_WEDDINGS_PATH = "/day-phone/own-weddings";

/** The list of the family's own weddings, and what every one of them is under. */
export const OWN_WEDDINGS_PATH = "/projects/weddings";

const PARTS = [
  { part: "", isOfGuests: false },
  { part: "/functions", isOfGuests: false },
  { part: "/files", isOfGuests: false },
  { part: "/guests", isOfGuests: true },
  { part: "/travel", isOfGuests: true },
  { part: "/rooms", isOfGuests: true },
] as const;
export type KeptOwnPart = (typeof PARTS)[number]["part"];

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const OF_A_WEDDING = new RegExp(`^${OWN_WEDDINGS_PATH}/(${UUID})(/[a-z-]+)?$`);
const ONE_FUNCTION = new RegExp(`^${OWN_WEDDINGS_PATH}/(${UUID})/functions/${UUID}$`);

/** The address of one part of the family's own wedding; `""` is the wedding itself. */
export const keptOwnPath = (projectId: string, part: KeptOwnPart): string =>
  `${OWN_WEDDINGS_PATH}/${projectId}${part}`;

/** The address of one of its functions, with what happens at it as AMPM shared it. */
export const ownFunctionPath = (projectId: string, functionId: string): string =>
  `${keptOwnPath(projectId, "/functions")}/${functionId}`;

/**
 * The parts of their wedding a family's phone asks for ahead, so that a page nobody opened yet is there too.
 *
 * @example
 * keptOwnPartsFor(me).map((part) => keptOwnPath(wedding.id, part));
 */
export function keptOwnPartsFor(me: MeResponse): readonly KeptOwnPart[] {
  const hasGuests = isFeatureOn(me, GUESTS_FEATURE);
  return PARTS.filter(({ isOfGuests }) => hasGuests || !isOfGuests).map(({ part }) => part);
}

/** Every address under a wedding that is its family's to keep, with a `*` for what differs, as `keptUnder` for the team. */
export const keptOwnUnder = (projectId: string, me: MeResponse): readonly string[] =>
  keptOwnPartsFor(me).flatMap((part) => {
    const path = keptOwnPath(projectId, part);
    return part === "/functions" ? [path, ownFunctionPath(projectId, "*")] : [path];
  });

/** The wedding an address is under, where it is one a family's phone may keep; null for every other address. */
export function ownWeddingAt(path: string): string | null {
  const [, projectId, part = ""] = OF_A_WEDDING.exec(path) ?? [];
  if (projectId === undefined) return ONE_FUNCTION.exec(path)?.[1] ?? null;
  return PARTS.some((each) => each.part === part) ? projectId : null;
}
