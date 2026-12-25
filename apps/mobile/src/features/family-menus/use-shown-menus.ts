import { useClientMenus } from "@ampm/api-client";
import type { ClientMenuItem } from "@ampm/core";

import { useHasGuests } from "@/features/family-guests/use-shown-guests";

interface ShownMenus {
  /** Those the family was shown, or none while AMPM has the guests switched off; undefined until they are read. */
  readonly items: readonly ClientMenuItem[] | undefined;
  readonly error: Error | null;
  readonly refetch: () => void;
}

/**
 * The menus of one of the family's weddings, for its title, its page and its functions alike. It asks for nothing while
 * the guests are switched off, when there are no menus either (D-353).
 *
 *   const { items } = useShownMenus(wedding.id);
 */
export function useShownMenus(projectId: string): ShownMenus {
  const hasGuests = useHasGuests();
  const { data, error, refetch } = useClientMenus(projectId, { enabled: hasGuests });
  return { items: hasGuests ? data?.items : [], error, refetch: () => void refetch() };
}
