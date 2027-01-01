import { ScreenHeader } from "@ampm/ui";

import { useIsOver } from "@/features/own-weddings/use-is-over";

import { menusLine } from "./family-menus.format";
import { useShownMenus } from "./use-shown-menus";

/**
 * Over what is served at the family's wedding: how many menus wait for them, and how many are settled.
 *
 *   <MenusTitle projectId={wedding.id} />
 */
export function MenusTitle({ projectId }: { readonly projectId: string }) {
  const items = useShownMenus(projectId).items ?? [];
  const line = menusLine(items, useIsOver(projectId));
  return <ScreenHeader size="display" title="Menus" subtitle={line || undefined} />;
}
