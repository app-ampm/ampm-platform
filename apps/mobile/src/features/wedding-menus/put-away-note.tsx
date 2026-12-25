import { useMoveMenu } from "@ampm/api-client";
import type { MenuDetail } from "@ampm/core";
import { Callout } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface PutAwayNoteProps {
  readonly projectId: string;
  readonly menu: MenuDetail;
  readonly canBringBack: boolean;
}

/** Over a menu that was put away: what that means, and the way back. */
export function PutAwayNote({ projectId, menu, canBringBack }: PutAwayNoteProps) {
  const move = useMoveMenu({ projectId, menuId: menu.id });
  const change = useSheetChange(() => undefined);
  const bringBack = (): void => {
    if (move.isPending) return;
    change(move, "reopen", () => ({ title: `${menu.title} is back`, tone: "success" }));
  };
  return (
    <Callout
      kind="info"
      title="This menu is put away"
      action={canBringBack ? { label: "Bring it back", onPress: bringBack } : undefined}
      testID="menu-put-away-note"
    >
      The family sees nothing of it, and nothing in it changes.
    </Callout>
  );
}
