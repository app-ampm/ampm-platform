import { useClientWeddings, useMe } from "@ampm/api-client";

import { weddingStop, type WeddingStop } from "./wedding-stop";

/** Why a record of theirs takes no change just now, by the wedding it is on; null when it does. */
export type StopOf = (projectId: string | null | undefined) => WeddingStop | null;

/**
 * Whether the client's enquiries and proposals can be changed, asked record by record (D-307): one on a
 * wedding on hold is only read, whatever plan they have. One on no wedding stops with them when their access
 * comes from a wedding on hold alone. The server decides; this keeps a page from offering what it refuses.
 *
 *   const stopOf = useWeddingStops();
 *   const stop = stopOf(enquiry.projectId); // { title: "Your wedding is on hold", message: "…" } | null
 */
export function useWeddingStops(): StopOf {
  const weddings = useClientWeddings().data?.items ?? [];
  const isReadOnly = useMe().data?.entitlements.readOnlyModules.includes("hotel_assistance");
  const stops = new Map(
    weddings.map((wedding) => [wedding.id, weddingStop(wedding, weddings.length === 1)]),
  );
  const first = isReadOnly ? ([...stops.values()].find((stop) => stop !== null) ?? null) : null;
  return (projectId) => (projectId ? (stops.get(projectId) ?? null) : first);
}
