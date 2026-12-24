import { useState, type ReactNode } from "react";

import { useMe, useWeddingCounts, useWeddings, type CursorListResult } from "@ampm/api-client";
import type { WeddingProjectSummary } from "@ampm/core";
import {
  EmptyState,
  LoadMore,
  QueryErrorState,
  Screen,
  Stack,
  useLayoutAt,
  type PageLink,
} from "@ampm/ui";

import { TableLoading } from "@/features/hotels-admin/table-card";
import { RequestsDoor } from "@/features/wedding-requests/requests-door";
import { useGoToSignIn } from "@/navigation/sign-in";
import { usePageLink } from "@/navigation/use-page-link";

import { useWeddingPermissions } from "./use-wedding-permissions";
import { WeddingCards } from "./wedding-cards";
import { WeddingsHeader } from "./weddings-header";
import { WeddingsTable } from "./weddings-table";
import { weddingHref, WEDDINGS_OFF } from "./weddings.format";
import { hasNone, weddingsQuery, weddingsViewOption, type WeddingsView } from "./weddings-views";

interface BodyProps {
  readonly weddings: CursorListResult<WeddingProjectSummary>;
  readonly linkTo: (projectId: string) => PageLink;
  readonly empty: ReactNode;
}

function WeddingsBody({ weddings, linkTo, empty }: BodyProps) {
  const isTable = useLayoutAt("md");
  const goToSignIn = useGoToSignIn();
  const { isOff } = useWeddingPermissions();
  if (isOff) return <EmptyState {...WEDDINGS_OFF} testID="weddings-off" />;
  if (weddings.isPending) return <TableLoading testID="weddings-loading" />;
  if (weddings.isError) {
    return (
      <QueryErrorState
        error={weddings.error}
        onRetry={weddings.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to view the weddings" }}
      />
    );
  }
  if (weddings.items.length === 0) return empty;
  return (
    <Stack gap={4.5}>
      {isTable ? (
        <WeddingsTable weddings={weddings.items} linkTo={linkTo} />
      ) : (
        <WeddingCards weddings={weddings.items} linkTo={linkTo} />
      )}
      <LoadMore
        hasMore={weddings.hasMore}
        loading={weddings.isLoadingMore}
        failed={weddings.loadMoreError}
        onLoadMore={weddings.loadMore}
        testID="weddings-load-more"
      />
    </Stack>
  );
}

interface EmptyProps {
  readonly view: WeddingsView;
  readonly isSearching: boolean;
  /** Whether the person has no wedding in any view. */
  readonly isFirst: boolean;
}

/** Nothing to list: no match, nothing in this view, or no wedding yet, with the way to the first. */
function WeddingsEmpty({ view, isSearching, isFirst }: EmptyProps) {
  const link = usePageLink();
  const { reachesAll, canCreate } = useWeddingPermissions();
  if (isSearching) {
    return (
      <EmptyState
        reason="noMatch"
        title="No weddings match"
        description="Try part of a name, the place, or the code."
        testID="weddings-none-match"
      />
    );
  }
  if (!isFirst) return <EmptyState {...weddingsViewOption(view).none} testID="weddings-none" />;
  return (
    <EmptyState
      icon="heart"
      title="No weddings yet"
      description={
        reachesAll || canCreate
          ? "Make the first once a client asks AMPM to plan theirs."
          : "One shows here once you are added to it."
      }
      action={
        canCreate
          ? { label: "New wedding", variant: "primary", ...link("/weddings/new") }
          : undefined
      }
      testID="weddings-none-yet"
    />
  );
}

/**
 * TW-30, the weddings (Admin-Weddings, Team-Weddings), the nearest first: a table from 768 and picture
 * cards on a phone, each opening its wedding. Someone who works on some of them sees those alone. The
 * server answers that there is nothing here while weddings are switched off.
 *
 *   <WeddingsListScreen tabBar={<AppTabBar />} />
 */
export function WeddingsListScreen({ tabBar }: { readonly tabBar?: ReactNode }) {
  const link = usePageLink();
  const isPhone = !useLayoutAt("md");
  const me = useMe().data;
  const [view, setView] = useState<WeddingsView>("comingUp");
  const [search, setSearch] = useState("");
  const counts = useWeddingCounts().data;
  const weddings = useWeddings(weddingsQuery(view, { search, userId: me?.principal.userId }), {
    keepPreviousData: true,
  });
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<WeddingsHeader counts={counts} view={view} onView={setView} onSearch={setSearch} />}
    >
      {isPhone ? <RequestsDoor /> : null}
      <WeddingsBody
        weddings={weddings}
        linkTo={(projectId) => link(weddingHref(projectId))}
        empty={
          <WeddingsEmpty
            view={view}
            isSearching={search !== ""}
            isFirst={counts !== undefined && hasNone(counts)}
          />
        }
      />
    </Screen>
  );
}
