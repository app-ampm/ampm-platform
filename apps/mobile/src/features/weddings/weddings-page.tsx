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
  ME,
  orderWords,
  type WeddingsChoice,
} from "./weddings-choice";
import { WeddingsPhoneList } from "./weddings-phone-list";
import { WeddingsEmpty, WeddingsStates } from "./weddings-states";
import { WeddingsTable } from "./weddings-table";
import { WeddingsChips, WeddingsTools } from "./weddings-tools";
import { weddingHref, weddingsTitle } from "./weddings.format";
import { hasNone } from "./weddings-views";

interface TopProps {
  readonly counts: WeddingProjectCounts | undefined;
  readonly choice: WeddingsChoice;
  readonly onChoice: (choice: WeddingsChoice) => void;
  readonly search: ListSearch;
}

/** How many there are and the way to a new one; under it, on a phone, which of them to show. */
function WeddingsTop({ counts, choice, onChoice, search }: TopProps) {
  const isWide = useLayoutAt("md");
  const link = usePageLink();
  const { isOff, reachesAll, canCreate } = useWeddingPermissions();
  if (isOff) return <ScreenHeader title="Weddings" />;
  return (
    <Stack gap={4}>
      <TeamListHeader
        title={reachesAll ? weddingsTitle(counts) : "My weddings"}
        subtitle={orderWords(choice)}
        search={search}
        add={
          canCreate
            ? { label: "New wedding", press: link("/weddings/new"), testID: "weddings-new" }
            : undefined
        }
      />
      {isWide ? null : <WeddingsChips counts={counts} choice={choice} onChoice={onChoice} />}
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
 * The weddings in the team's new look (D-361), the nearest first: at a desk one row of tools over a table, on a phone
 * the next one with its picture and a row for each after it.
 *
 *   <WeddingsPage tabBar={<AppTabBar />} />
 */
export function WeddingsPage({ tabBar }: { readonly tabBar?: ReactNode }) {
  const isWide = useLayoutAt("md");
  const link = usePageLink();
  const userId = useMe().data?.principal.userId;
  const { isOff } = useWeddingPermissions();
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
  const list = {
    weddings: weddings.items,
    linkTo: (projectId: string) => link(weddingHref(projectId)),
  };
  return (
    <Screen width="wide" tabBar={tabBar} header={<WeddingsTop {...top} />}>
      <Stack gap={5}>
        {isWide && !isOff ? <WeddingsTools {...top} /> : null}
        <WeddingsStates
          weddings={weddings}
          empty={<NoWeddings counts={counts} choice={choice} search={search} />}
        >
          {isWide ? (
            <WeddingsTable {...list} />
          ) : (
            <WeddingsPhoneList {...list} hasNext={choice.show === "comingUp" && words === ""} />
          )}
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
