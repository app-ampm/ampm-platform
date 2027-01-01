import { useState } from "react";

import type { VendorOptionItem } from "@ampm/core";
import { useLayoutAt } from "@ampm/ui";

import { EVERY_KIND } from "./kind-tiles";
import { chosenOf } from "./vendor-kinds.format";
import { vendorGroups, type VendorGroup } from "./vendor-options.format";

export interface ShownKind {
  readonly groups: readonly VendorGroup[];
  /** The kind on show, or `EVERY_KIND`. */
  readonly shown: string;
  readonly onShow: (kind: string) => void;
  /** What is on show: one kind of work, or all of them. */
  readonly shownGroups: readonly VendorGroup[];
  /** Whether the kind on show has a vendor the family chose, on the ivory card beside the others. */
  readonly hasChosenCard: boolean;
}

/**
 * Which kind of work the page shows: the first until somebody asks for another, or for all of them at once.
 *
 *   const { groups, shown, onShow, shownGroups } = useShownKind(options);
 */
export function useShownKind(options: readonly VendorOptionItem[]): ShownKind {
  const [asked, setAsked] = useState<string | null>(null);
  const isWide = useLayoutAt("md");
  const groups = vendorGroups(options);
  // The last vendor of a kind can go while the kind is on show: then the first is again.
  const isThere = asked === EVERY_KIND || groups.some(({ category }) => category.id === asked);
  const shown = asked !== null && isThere ? asked : (groups[0]?.category.id ?? EVERY_KIND);
  const shownGroups =
    shown === EVERY_KIND ? groups : groups.filter(({ category }) => category.id === shown);
  const [only] = shownGroups;
  return {
    groups,
    shown,
    onShow: setAsked,
    shownGroups,
    hasChosenCard:
      isWide && shown !== EVERY_KIND && only !== undefined && chosenOf(only.options) !== undefined,
  };
}
