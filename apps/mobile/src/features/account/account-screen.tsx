import type { ReactNode } from "react";

import { useMe } from "@ampm/api-client";
import {
  Button,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  type QueryErrorSignIn,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { SignOutButton } from "@/navigation/sign-out-button";
import { usePageLink } from "@/navigation/use-page-link";
import { useUnreadNoticeCount } from "@/navigation/use-unread-notices";
import { useWindowClass } from "@/navigation/use-window-class";

import { AccountDesk } from "./account-desk";
import { AccountPhone } from "./account-phone";

export interface AccountScreenProps {
  /** The app's tab bar on a phone (the route passes `<AppTabBar />`); this screen is More. */
  readonly tabBar?: ReactNode;
}

const SIGN_IN: QueryErrorSignIn = {
  title: "Sign in to see your account",
  description: "Your details, your plan and your notices are here once you’re signed in.",
};

/** At a desk, the way to the notices: the portal's navigation has no page of its own for them. */
function WhatsNew() {
  const link = usePageLink();
  const unread = useUnreadNoticeCount();
  return (
    <Button variant="secondary" {...link("/account/notifications")} testID="account-notices">
      {unread > 0 ? `Notifications, ${unread}` : "Notifications"}
    </Button>
  );
}

/**
 * More (AmMore) and "Your account" at a desk: `/me` with the shared states
 * (standards §2.7 step 5). Without `/me` the navigation shows only this screen's tab, so sign-out stays in
 * reach under the error when the account cannot be read (a server error, an account the API no longer
 * resolves).
 */
export function AccountScreen({ tabBar }: AccountScreenProps) {
  const me = useMe();
  const goToSignIn = useGoToSignIn();
  const { isWide } = useWindowClass();
  // On a phone the person is the page's heading, once they are known.
  const header = isWide ? (
    <ScreenHeader
      size={me.data?.principal.type === "staff" ? "title" : "display"}
      title="Your account"
      trailing={me.data ? <WhatsNew /> : undefined}
    />
  ) : me.data ? undefined : (
    <ScreenHeader title="More" />
  );
  return (
    <Screen width="wide" tabBar={tabBar} header={header}>
      {me.isPending ? (
        <AccountLoading />
      ) : me.isError ? (
        <QueryErrorState
          error={me.error}
          onRetry={() => void me.refetch()}
          onSignIn={goToSignIn}
          signIn={SIGN_IN}
          errorFooter={<SignOutButton className="md:self-center" />}
        />
      ) : isWide ? (
        <AccountDesk me={me.data} />
      ) : (
        <AccountPhone me={me.data} />
      )}
    </Screen>
  );
}

function AccountLoading() {
  return (
    <Stack gap={4} testID="account-loading">
      <Skeleton className="h-20 w-full rounded-md" />
      <Skeleton className="h-72 w-full rounded-md" />
    </Stack>
  );
}
