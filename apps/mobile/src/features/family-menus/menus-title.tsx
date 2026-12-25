import { ScreenHeader } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { MENUS_LINE, menusHeadline } from "./family-menus.format";
import { useShownMenus } from "./use-shown-menus";

/**
 * Over what is served at the family's wedding: how many menus wait for them, and how many are settled.
 *
 *   <MenusTitle projectId={wedding.id} />
 */
export function MenusTitle({ projectId }: { readonly projectId: string }) {
  const { isWide } = useWindowClass();
  const items = useShownMenus(projectId).items ?? [];
  return (
    <ScreenHeader
      size="display"
      title={menusHeadline(items)}
      subtitle={isWide && items.length > 0 ? MENUS_LINE : undefined}
    />
  );
}
