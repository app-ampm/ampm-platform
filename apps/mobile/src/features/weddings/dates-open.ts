import type { WeddingProjectSummary } from "@ampm/core";

type Dated = Pick<WeddingProjectSummary, "datesTentative" | "status">;

/** From its first day on, nobody waits to hear whether a wedding's days are fixed. */
const HAPPENED: ReadonlySet<Dated["status"]> = new Set(["live", "closure", "closed"]);

/**
 * Whether a wedding's days may still move, which its pages say beside them. One that is going on or over
 * never does, though nobody ever ticked its dates as fixed (D-432).
 *
 * @example
 * areDatesOpen({ datesTentative: true, status: "live" }); // false
 */
export const areDatesOpen = ({ datesTentative, status }: Dated): boolean =>
  datesTentative && !HAPPENED.has(status);
