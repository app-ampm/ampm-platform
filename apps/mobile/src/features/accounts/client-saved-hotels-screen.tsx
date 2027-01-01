import type { ReactNode } from "react";

import { useClientSavedHotels, type CursorListResult } from "@ampm/api-client";
import type { SavedHotelStaffView } from "@ampm/core";
import {
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useIsListed } from "@/navigation/team-look";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";

import { ClientSavedHotelsTable } from "./client-saved-hotels-table";
import { SavedHotelsPhoneList } from "./saved-hotels-phone-list";

interface BodyProps {
  readonly saved: CursorListResult<SavedHotelStaffView>;
  readonly linkTo: (accountId: string) => PageLink;
}

function SavedLoading() {
  return (
    <Stack gap={3} testID="client-saved-hotels-loading">
      <Skeleton className="h-14 w-full rounded-md" />
      <Skeleton className="h-14 w-full rounded-md" />
      <Skeleton className="h-14 w-full rounded-md" />
    </Stack>
  );
}

function NoneSaved() {
  return (
    <EmptyState
      title="No saved hotels yet"
      description="Hotels appear here as clients save them."
    />
  );
}

function SavedBody({ saved, linkTo }: BodyProps) {
  const goToSignIn = useGoToSignIn();
  const isWide = useLayoutAt("md");
  if (saved.isPending) return <SavedLoading />;
  if (saved.isError) {
    return (
      <QueryErrorState
        error={saved.error}
        onRetry={saved.refetch}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to view saved hotels",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (saved.items.length === 0) return <NoneSaved />;
  const Rows = isWide ? ClientSavedHotelsTable : SavedHotelsPhoneList;
  return (
    <Stack gap={5}>
      <Rows items={saved.items} linkTo={linkTo} />
      <LoadMore
        hasMore={saved.hasMore}
        loading={saved.isLoadingMore}
        failed={saved.loadMoreError}
        onLoadMore={saved.loadMore}
        testID="client-saved-hotels-load-more"
      />
    </Stack>
  );
}

export interface ClientSavedHotelsScreenProps {
  readonly tabBar?: ReactNode;
}

/**
 * Every client's saved hotels, newest first (permission-matrix §5.16 "Hotel shortlist" for SA, SM, HT):
 * what clients are interested in as they explore, across the whole book, so the team can follow up. Each
 * row opens the client's hub, where their whole list sits beside their enquiries. Reached from the
 * Clients list; the server refuses a role without `hotels.saved_hotels.read`.
 *
 *   <ClientSavedHotelsScreen tabBar={<AppTabBar />} />
 */
export function ClientSavedHotelsScreen({ tabBar }: ClientSavedHotelsScreenProps) {
  const link = usePageLink();
  const back = useBackTo("/leads/accounts");
  const isListed = useIsListed(false);
  const saved = useClientSavedHotels();
  const linkTo = (accountId: string): PageLink =>
    link({ pathname: "/leads/accounts/[accountId]", params: { accountId } });
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <ScreenHeader
          title="Saved hotels"
          subtitle="What each client has kept while looking, newest first."
          onBack={isListed ? undefined : back}
          backLabel="Clients"
        />
      }
    >
      <SavedBody saved={saved} linkTo={linkTo} />
    </Screen>
  );
}
