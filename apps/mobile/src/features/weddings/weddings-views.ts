import type { WeddingsQuery } from "@ampm/api-client";
import type { WeddingProjectCounts } from "@ampm/core";

/** The ways of looking at the weddings (Admin-Weddings' chips). */
export type WeddingsView = "comingUp" | "mine" | "closing" | "finished";

export interface WeddingsViewOption {
  readonly view: WeddingsView;
  readonly label: string;
  /** What an empty one says. */
  readonly none: { readonly title: string; readonly description: string };
}

const VIEWS: readonly WeddingsViewOption[] = [
  {
    view: "comingUp",
    label: "Coming up",
    none: {
      title: "No weddings coming up",
      description: "One shows here as soon as it is made.",
    },
  },
  {
    view: "mine",
    label: "Mine",
    none: {
      title: "You aren’t running a wedding",
      description: "The ones you are given to run show here.",
    },
  },
  {
    view: "closing",
    label: "Closing",
    none: {
      title: "Nothing is closing",
      description: "After its last day a wedding waits here until its bills and files are done.",
    },
  },
  {
    view: "finished",
    label: "Finished",
    none: {
      title: "None finished yet",
      description: "A wedding moves here once everything about it is closed.",
    },
  },
];

/** The chips over the list; "Mine" only for someone who sees weddings that are not theirs too. */
export function weddingsViews(reachesAll: boolean): readonly WeddingsViewOption[] {
  return reachesAll ? VIEWS : VIEWS.filter(({ view }) => view !== "mine");
}

export function weddingsViewOption(view: WeddingsView): WeddingsViewOption {
  return VIEWS.find((option) => option.view === view) ?? (VIEWS[0] as WeddingsViewOption);
}

/** What the list asks the server for a view: "mine" are those to come that this person runs. */
export function weddingsQuery(
  view: WeddingsView,
  { search, userId }: { readonly search: string; readonly userId: string | undefined },
): WeddingsQuery {
  const words = search ? { search } : {};
  if (view === "closing" || view === "finished") return { view, ...words };
  const mine = view === "mine" && userId ? { leadUserId: userId } : {};
  return { view: "coming_up", ...mine, ...words };
}

/** Whether the person has no wedding at all, in any view. */
export function hasNone(counts: WeddingProjectCounts): boolean {
  return counts.comingUp + counts.closing + counts.finished === 0;
}
