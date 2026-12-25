import { useState, type ReactNode } from "react";

import { useMe, useWeddingCounts, useWeddings } from "@ampm/api-client";
import { LoadMore, Screen, Stack, useLayoutAt } from "@ampm/ui";

import { RequestsDoor } from "@/features/wedding-requests/requests-door";
import { usePageLink } from "@/navigation/use-page-link";

import { WeddingCards } from "./wedding-cards";
import { WeddingsHeader } from "./weddings-header";
import { WeddingsEmpty, WeddingsStates } from "./weddings-states";
import { WeddingsTable } from "./weddings-table";
import { weddingHref } from "./weddings.format";
import { hasNone, weddingsQuery, type WeddingsView } from "./weddings-views";

/**
 * The weddings before the team's new look (Admin-Weddings, Team-Weddings), the nearest first: a table from 768 and
 * picture cards on a phone, each opening its wedding. It goes with the switch.
 *
 *   <WeddingsOldPage tabBar={<AppTabBar />} />
 */
export function WeddingsOldPage({ tabBar }: { readonly tabBar?: ReactNode }) {
  const link = usePageLink();
  const isPhone = !useLayoutAt("md");
  const me = useMe().data;
  const [view, setView] = useState<WeddingsView>("comingUp");
  const [search, setSearch] = useState("");
  const counts = useWeddingCounts().data;
  const weddings = useWeddings(weddingsQuery(view, { search, userId: me?.principal.userId }), {
    keepPreviousData: true,
  });
  const List = isPhone ? WeddingCards : WeddingsTable;
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<WeddingsHeader counts={counts} view={view} onView={setView} onSearch={setSearch} />}
    >
      {isPhone ? <RequestsDoor /> : null}
      <WeddingsStates
        weddings={weddings}
        empty={
          <WeddingsEmpty
            view={view}
            isSearching={search !== ""}
            isFirst={counts !== undefined && hasNone(counts)}
          />
        }
      >
        <Stack gap={4.5}>
          <List weddings={weddings.items} linkTo={(projectId) => link(weddingHref(projectId))} />
          <LoadMore
            hasMore={weddings.hasMore}
            loading={weddings.isLoadingMore}
            failed={weddings.loadMoreError}
            onLoadMore={weddings.loadMore}
            testID="weddings-load-more"
          />
        </Stack>
      </WeddingsStates>
    </Screen>
  );
}
