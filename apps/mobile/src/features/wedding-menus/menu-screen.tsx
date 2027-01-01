import type { ReactNode } from "react";

import { useMe, useMenu } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { WeddingHead } from "@/features/weddings/wedding-head";
import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingMenusHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { MenuPage } from "./menu-page";
import { useMenuPermissions } from "./use-menu-permissions";

/** What the page is called until the menu's own name is known. */
const TITLE = "Menu";
const SIGN_IN = "Sign in to view this menu";
const NOT_FOUND = {
  title: "We couldn’t find this menu",
  description: "It may have been deleted, or it isn’t yours to look at.",
};

interface MenuBodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly menuId: string;
}

/** What the page says until there is a menu to show, or because there is none. */
function NoMenu({ wedding, menuId }: MenuBodyProps) {
  const { canOpen } = useMenuPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  const menu = useMenu({ projectId: wedding.id, menuId }, { enabled: canOpen });
  const goToSignIn = useGoToSignIn();
  if (menu.isError) {
    return (
      <QueryErrorState
        error={menu.error}
        onRetry={() => void menu.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: SIGN_IN }}
        notFound={NOT_FOUND}
      />
    );
  }
  if (!isKnown || canOpen) return <PartLoading testID="menu-loading" />;
  return <EmptyState {...NOT_FOUND} testID="menu-none" />;
}

function MenuBody({ wedding, menuId }: MenuBodyProps) {
  const { canOpen } = useMenuPermissions(wedding);
  const menu = useMenu({ projectId: wedding.id, menuId }, { enabled: canOpen });
  if (menu.data) return <MenuPage wedding={wedding} menu={menu.data} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="menus" record={TITLE} />
      <NoMenu wedding={wedding} menuId={menuId} />
    </>
  );
}

export interface MenuScreenProps {
  readonly projectId: string;
  readonly menuId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One menu of a wedding (TW-35, D-379): its versions dish by dish, where each stands with the family and what they
 * said, who comes to eat it, and what can be done next: write a draft, share it, take it back, or put the menu away. One
 * that is not this person's, or that does not exist, reads the same.
 *
 *   <MenuScreen projectId={projectId} menuId={menuId} tabBar={<AppTabBar />} />
 */
export function MenuScreen({ projectId, menuId, tabBar }: MenuScreenProps) {
  return (
    <WeddingPartScreen
      projectId={projectId}
      section="menus"
      title={TITLE}
      home={weddingMenusHref(projectId)}
      backLabel="Back to the menus"
      signIn={SIGN_IN}
      notFound={NOT_FOUND}
      tabBar={tabBar}
      testID="menu-page"
      hasOwnHead
    >
      {(wedding) => <MenuBody wedding={wedding} menuId={menuId} />}
    </WeddingPartScreen>
  );
}
