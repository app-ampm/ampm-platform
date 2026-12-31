import { ScreenHeader } from "@ampm/ui";

import { menusLine } from "./family-menus.format";
import { useShownMenus } from "./use-shown-menus";

/**
 * Over what is served at the family's wedding: how many menus wait for them, and how many are settled.
 *
 *   <MenusTitle projectId={wedding.id} />
 */
export function MenusTitle({ projectId }: { readonly projectId: string }) {
  const items = useShownMenus(projectId).items ?? [];
  return <ScreenHeader size="display" title="Menus" subtitle={menusLine(items)} />;
}
