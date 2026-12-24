import { listReach } from "../policy/list-reach.js";
import type { Principal } from "../policy/principal.types.js";

/*
 * What the team's calendar (TW-02, D-341) asks of each module that has something on a day. The calendar stands over
 * them all and reads no table; each answers for its own records, by its own rules of who reads them.
 */

/** Some days, both ends among them, as the wire writes them: "2027-04-21". */
export interface DaySpan {
  readonly from: string;
  readonly to: string;
}

interface NamedWedding {
  readonly id: string;
  readonly name: string;
}

/** Those days, and the weddings the answer may be about, by their id. */
export interface CalendarAsk extends DaySpan {
  readonly weddings: ReadonlyMap<string, NamedWedding>;
}

/** Whether this person is on the wedding's team. */
export const isOnTeam = (principal: Principal, projectId: string): boolean =>
  principal.type !== "system" && principal.memberships.some((seat) => seat.projectId === projectId);

/**
 * Of the weddings asked about, those whose records under `key` this person reads: all of them, those they are on
 * the team of, or none.
 *
 * @example
 * const projectIds = weddingsRead(principal, "functions.functions.read", ask); // the hotel team: its own
 */
export function weddingsRead(principal: Principal, key: string, ask: CalendarAsk): string[] {
  const scope = listReach(principal, key);
  const ids = [...ask.weddings.keys()];
  if (scope === "all") return ids;
  return scope === "assigned" ? ids.filter((id) => isOnTeam(principal, id)) : [];
}
