import { useWeddings } from "@ampm/api-client";
import type { ReportWeddings, WeddingProjectSummary } from "@ampm/core";

/** As many as one page of the list holds: far more than AMPM plans at a time. */
const PAGE = { limit: 100 } as const;

/**
 * The weddings a report can be narrowed to, of those it is about: the ones under way first, soonest first, then the
 * finished ones from the latest back.
 *
 *   const weddings = useWeddingChoices("current");
 */
export function useWeddingChoices(which: ReportWeddings): readonly WeddingProjectSummary[] {
  const isGoingOn = { enabled: which !== "finished" };
  const comingUp = useWeddings({ view: "coming_up", ...PAGE }, isGoingOn).items;
  const closing = useWeddings({ view: "closing", ...PAGE }, isGoingOn).items;
  const finished = useWeddings({ view: "finished", ...PAGE }, { enabled: which !== "current" });
  return [
    ...(isGoingOn.enabled ? [...comingUp, ...closing] : []),
    ...(which === "current" ? [] : finished.items),
  ];
}
