import { use, useMemo, type ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { sizes, spacingPx } from "@ampm/tokens";
import { Button, PageChips, uiCopy } from "@ampm/ui";

import { IsListedContext, TeamLookContext, type TeamLook } from "./team-look";
import { teamMenuAt, type TeamMenu } from "./team-menu";
import { pageItems, useOpenPage } from "./team-nav";
import { TopStripFrame } from "./top-strip-frame";
import { useTeamWaiting } from "./use-team-waiting";

/** The row's height before it is measured: 8 or 16 over the pills, 4 round them, 4 and the line under them. */
function rowRoom(isWide: boolean): number {
  const pill = Number.parseFloat(sizes.touch) * 16;
  return spacingPx[isWide ? "4" : "2"] + pill + 3 * spacingPx["1"] + 1;
}

interface PagesRowProps {
  readonly look: TeamLook;
  readonly menu: TeamMenu;
}

/** The pages of the open place in a row, and the way to have the list back where it was put away. */
function PagesRow({ look, menu }: PagesRowProps) {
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

export interface PagesFrameProps {
  /** Where the screens are: the window's path in a browser, the page's own route on a phone. */
  readonly pathname: string;
  readonly children: ReactNode;
}

/**
 * The second step of the team's menu, over the pages, where it is a row. In a browser it lies over the whole
 * stack, so it keeps the keyboard's place from page to page. On a phone each page of the stack has its own, which
 * moves with it, so a page that opens over another never pushes the one beneath. The pages keep clear of it by
 * their top inset. Whoever has the old menu has nothing here.
 *
 *   <PagesFrame pathname={usePathname()}><Stack /></PagesFrame>
 */
export function PagesFrame({ pathname, children }: PagesFrameProps) {
  const look = use(TeamLookContext);
  const { top } = useSafeAreaInsets();
  const menu = useMemo(() => look && teamMenuAt(look.me, pathname, look), [look, pathname]);
  const strip = look && menu?.shape === "row" ? <PagesRow look={look} menu={menu} /> : null;
  return (
    <IsListedContext value={menu ? menu.isListed : null}>
      <TopStripFrame
        strip={strip}
        room={top + rowRoom(look?.window.isWide ?? false)}
        isBesideMenu
        testID="pages-row"
      >
        {children}
      </TopStripFrame>
    </IsListedContext>
  );
}

/** The path of a page of the stack, by its route's name: "leads/accounts/index" is "/leads/accounts". */
export function routePath(name: string): string {
  return `/${name.replace(/(^|\/)index$/, "")}`;
}
