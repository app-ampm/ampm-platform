import { useState, type ReactNode } from "react";

import { useMe, useWeddingCounts, useWeddings } from "@ampm/api-client";
import type { WeddingProjectCounts } from "@ampm/core";
import { EmptyState, LoadMore, Screen, ScreenHeader, Stack, useLayoutAt } from "@ampm/ui";

import { TeamListHeader, type ListSearch } from "@/components/team-list-header";
import { usePageLink } from "@/navigation/use-page-link";

import { useWeddingPermissions } from "./use-wedding-permissions";
import {
  ANYONE,
  choiceQuery,
  EVERY_WEDDING,
  listLine,
  ME,
  type WeddingsChoice,
} from "./weddings-choice";
import { WeddingsEmpty, WeddingsStates } from "./weddings-states";
import { WeddingsTable } from "./weddings-table";
import { WeddingsTools } from "./weddings-tools";
import { weddingHref } from "./weddings.format";
import { hasNone } from "./weddings-views";

interface TopProps {
  readonly counts: WeddingProjectCounts | undefined;
  readonly choice: WeddingsChoice;
  readonly onChoice: (choice: WeddingsChoice) => void;
  readonly search: ListSearch;
}

/** What the list is and the way to a new one, then which of them to show. */
function WeddingsTop(props: TopProps) {
  const { counts, choice, search } = props;
  const link = usePageLink();
  const { isOff, reachesAll, canCreate } = useWeddingPermissions();
  if (isOff) return <ScreenHeader title="Weddings" />;
  const isWhole = reachesAll && choice.runBy === ANYONE && search.words === "";
  return (
    <Stack gap={5}>
      <TeamListHeader
        title={reachesAll ? "Weddings" : "My weddings"}
        subtitle={listLine(counts, choice, isWhole)}
        search={search}
        add={
          canCreate
            ? { label: "Start a wedding", press: link("/weddings/new"), testID: "weddings-new" }
            : undefined
        }
      />
      <WeddingsTools {...props} />
    </Stack>
  );
}

/** Why the list holds nothing: nobody's, none of this kind, or none that a colleague runs. */
function NoWeddings({ counts, choice, search }: Omit<TopProps, "onChoice">) {
  const isColleagues = choice.runBy !== ANYONE && choice.runBy !== ME;
  if (
    search.words === "" &&
    (isColleagues || (choice.runBy === ME && choice.show !== "comingUp"))
  ) {
    return (
      <EmptyState
        reason="noMatch"
        title="No weddings match"
        description="Choose Everyone, or show the others."
        testID="weddings-none-match"
      />
    );
  }
  return (
    <WeddingsEmpty
      view={choice.runBy === ME ? "mine" : choice.show}
      isSearching={search.words !== ""}
      isFirst={counts !== undefined && hasNone(counts)}
    />
  );
}

/**
 * The weddings (AWedList), the nearest first: which of them to show over one table, a block each on a phone.
 *
 *   <WeddingsPage tabBar={<AppTabBar />} />
 */
export function WeddingsPage({ tabBar }: { readonly tabBar?: ReactNode }) {
  const isWide = useLayoutAt("md");
  const link = usePageLink();
  const userId = useMe().data?.principal.userId;
  const [choice, setChoice] = useState(EVERY_WEDDING);
  const [words, setWords] = useState("");
  const counts = useWeddingCounts().data;
  const weddings = useWeddings(choiceQuery(choice, { search: words, userId }), {
    keepPreviousData: true,
  });
  const search: ListSearch = {
    label: "Search weddings",
    hint: "Couple, place or code",
    words,
    onSearch: setWords,
    testID: "weddings-search",
  };
  const top = { counts, choice, onChoice: setChoice, search };
  return (
    <Screen width="wide" tabBar={tabBar} header={<WeddingsTop {...top} />}>
      <Stack gap={5}>
        <WeddingsStates
          weddings={weddings}
          empty={<NoWeddings counts={counts} choice={choice} search={search} />}
        >
          <WeddingsTable
            weddings={weddings.items}
            linkTo={(projectId) => link(weddingHref(projectId))}
          />
          <LoadMore
            hasMore={weddings.hasMore}
            loading={weddings.isLoadingMore}
            failed={weddings.loadMoreError}
            onLoadMore={weddings.loadMore}
            fullWidth={!isWide}
            testID="weddings-load-more"
          />
        </WeddingsStates>
      </Stack>
    </Screen>
  );
}
