import type { ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import { EmptyState, QueryErrorState, Screen, ScreenHeader, uiCopy, useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useGoToSignIn } from "@/navigation/sign-in";
import { hasAdminConsole } from "@/navigation/staff-areas";

import { KeyRules } from "./key-rules";
import { settingsGroups } from "./settings-groups";
import { SettingsList } from "./settings-list";

export interface AdminConsoleScreenProps {
  /** The app's tab bar (the route supplies it); the screen keeps room for it at the end. */
  readonly tabBar?: ReactNode;
}

/**
 * The settings of whoever runs the platform (TW-90 to TW-96, ASettings): the pages in the menu's groups, and beside
 * them the few rules people ask about. The open menu lists the same pages, so this is where a phone, and a window whose
 * menu is folded to icons, choose one. Someone signed out is asked to sign in, and anyone else who reaches it is told it
 * isn't open to them, rather than shown a list of pages that each refuse.
 *
 *   <AdminConsoleScreen tabBar={<AppTabBar />} />
 */
export function AdminConsoleScreen({ tabBar }: AdminConsoleScreenProps) {
  const isTablet = useLayoutAt("md");
  const goToSignIn = useGoToSignIn();
  const query = useMe();
  const me = query.data;
  const isClosed = me !== undefined && !hasAdminConsole(me);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title="Settings" subtitle="How AMPM runs, and who runs it" />}
    >
      {isClosed ? (
        <EmptyState icon="lock" {...uiCopy.queryError.notOpen} testID="admin-closed" />
      ) : query.isError && !me ? (
        <QueryErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to see the settings" }}
        />
      ) : (
        <PageColumns
          look="close"
          main={<SettingsList groups={settingsGroups(me, isTablet)} />}
          side={me ? <KeyRules /> : null}
        />
      )}
    </Screen>
  );
}
