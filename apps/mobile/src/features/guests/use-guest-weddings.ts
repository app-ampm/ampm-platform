import { useMemo } from "react";

import { useWeddings } from "@ampm/api-client";
import { indiaDay, type WeddingProjectSummary } from "@ampm/core";

import { useGuestPermissions } from "./use-guest-permissions";
import { weddingsInOrder } from "./weddings-in-order";

/** As many as one page of the list holds: far more than AMPM plans at a time. */
const PAGE = { limit: 100 } as const;

export interface GuestWeddings {
  /** Those the person is on that are under way: the next one first, and those that are over last. */
  readonly items: readonly WeddingProjectSummary[];
  readonly isPending: boolean;
  /** The name of one of them; undefined for a wedding that is not among them. */
  readonly nameOf: (projectId: string) => string | undefined;
}

/**
 * The weddings whose guests can be shown, for the picker over every guest page. A page that others open too says when to
 * read them.
 *
 *   const weddings = useGuestWeddings();
 *   weddings.items[0]; // the next one, where the list opens
 */
export function useGuestWeddings(options: { readonly enabled?: boolean } = {}): GuestWeddings {
  const { canOpen } = useGuestPermissions();
  const { enabled = canOpen } = options;
  const comingUp = useWeddings({ view: "coming_up", ...PAGE }, { enabled });
  const closing = useWeddings({ view: "closing", ...PAGE }, { enabled });
  const items = useMemo(
    () => weddingsInOrder([...comingUp.items, ...closing.items], indiaDay(new Date())),
    [comingUp.items, closing.items],
  );
  return {
    items,
    isPending: comingUp.isPending || closing.isPending,
    nameOf: (projectId) => items.find(({ id }) => id === projectId)?.name,
  };
}
