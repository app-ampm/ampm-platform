import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, PageChips, uiCopy } from "@ampm/ui";

import type { TeamLook } from "./team-look";
import type { TeamMenu } from "./team-menu";
import { pageItems, useOpenPage } from "./team-nav";
import { useTeamWaiting } from "./use-team-waiting";

export interface PagesRowProps {
  readonly look: TeamLook;
  readonly menu: TeamMenu;
}

/**
 * The pages of the open place in a row, and the way to have the list back where it was put away.
 *
 *   <PagesRow look={look} menu={menu} />
 */
export function PagesRow({ look, menu }: PagesRowProps) {
  const { top } = useSafeAreaInsets();
  const waiting = useTeamWaiting(look.me);
  const openPage = useOpenPage(menu.pages);
  const canShowList = look.window.hasPageList && look.isListHidden;
  return (
    <View className="border-b border-subtle bg-surface" style={{ paddingTop: top }}>
      <View className="flex-row items-center gap-1 px-4.5 pb-1 pt-2 md:px-6 md:pt-4 lg:px-8">
        {canShowList ? (
          <Button
            variant="ghost"
            size="sm"
            icon="panel-open"
            accessibilityLabel={uiCopy.pageMenu.show}
            onPress={() => look.setListHidden(false)}
            testID="team-pages-show"
          />
        ) : null}
        <PageChips
          place={menu.place?.label ?? ""}
          pages={pageItems(menu.pages, waiting)}
          activeKey={menu.page}
          onSelect={openPage}
          testID="team-pages"
        />
      </View>
    </View>
  );
}
