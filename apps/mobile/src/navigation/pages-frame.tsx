import { use, useMemo, type ReactNode } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { sizes, spacingPx } from "@ampm/tokens";
import { PageGround } from "@ampm/ui";

import { PagesRow } from "@/areas/menus";

import { useGroundAt } from "./page-ground";
import { IsListedContext, TeamLookContext } from "./team-look";
import { TopStripFrame } from "./top-strip-frame";

/** The row's height before it is measured: 8 or 16 over the pills, 4 round them, 4 and the line under them. */
function rowRoom(isWide: boolean): number {
  const pill = Number.parseFloat(sizes.touch) * 16;
  return spacingPx[isWide ? "4" : "2"] + pill + 3 * spacingPx["1"] + 1;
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
 * their top inset. Whoever has the old menu has nothing here. The pages and the row stand on the ground of their
 * address, the team's own on day; the menu beside them and the phone's bar stay on night.
 *
 *   <PagesFrame pathname={usePathname()}><Stack /></PagesFrame>
 */
export function PagesFrame({ pathname, children }: PagesFrameProps) {
  const look = use(TeamLookContext);
  const { top } = useSafeAreaInsets();
  const menu = useMemo(() => look && look.menuAt(pathname), [look, pathname]);
  const strip = look && menu?.shape === "row" ? <PagesRow look={look} menu={menu} /> : null;
  return (
    <PageGround ground={useGroundAt()(pathname)}>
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
    </PageGround>
  );
}

/** The path of a page of the stack, by its route's name: "leads/accounts/index" is "/leads/accounts". */
export function routePath(name: string): string {
  return `/${name.replace(/(^|\/)index$/, "")}`;
}
