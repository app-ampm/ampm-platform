import { useRef, useState, type ComponentRef } from "react";
import { View } from "react-native";

import { useHomesToCall } from "@ampm/api-client";
import type { HomesToCallPage, HomesToCallShow, HomeToCall } from "@ampm/core";
import {
  EmptyState,
  FilterChip,
  LoadMore,
  QueryErrorState,
  Stack,
  useLayoutAt,
  useScrollToPart,
} from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { useListTop } from "@/components/use-list-top";
import { TableLoading } from "@/features/hotels-admin/table-card";
import { useGoToSignIn } from "@/navigation/sign-in";

import { CallFigures } from "./call-figures";
import { CallRows } from "./call-rows";
import { CALLS_VIEWS, type CallsViewOption } from "./guest-calls.format";
import { HomeCall } from "./home-call";

interface ChipsProps {
  readonly counts: HomesToCallPage["counts"] | undefined;
  readonly show: HomesToCallShow;
  readonly onShow: (show: HomesToCallShow) => void;
}

/** Which homes: all that wait, the reader's own, or those for another day. */
function ShowChips({ counts, show, onShow }: ChipsProps) {
  const isPhone = !useLayoutAt("md");
  return (
    <ListTools isRolling={isPhone} testID="calls-show">
      {CALLS_VIEWS.map(({ value, label }) => (
        <FilterChip
          key={value}
          label={label}
          count={counts?.[value]}
          selected={value === show}
          onPress={() => onShow(value)}
          testID={`calls-show-${value}`}
        />
      ))}
    </ListTools>
  );
}

interface ListProps {
  readonly calls: ReturnType<typeof useHomesToCall>;
  readonly view: CallsViewOption;
  readonly chosenId: string | undefined;
  readonly onOpen: (home: HomeToCall) => void;
}

/** The homes of one of the three lists. */
function CallList({ calls, view, chosenId, onOpen }: ListProps) {
  if (calls.items.length === 0) {
    return <EmptyState icon="phone" {...view.none} testID="calls-none" />;
  }
  return (
    <Stack gap={4.5} testID="calls-list">
      <CallRows homes={calls.items} show={view.value} onOpen={onOpen} chosenId={chosenId} />
      <LoadMore
        hasMore={calls.hasMore}
        loading={calls.isLoadingMore}
        failed={calls.loadMoreError}
        onLoadMore={calls.loadMore}
        testID="calls-more"
      />
    </Stack>
  );
}

/**
 * The home whose call shows, the first until another is pressed, and the way to its card: a phone has that over the
 * list, and a long list leaves it behind.
 */
function useChosenHome(items: readonly HomeToCall[]) {
  const [openedId, setOpenedId] = useState<string | null>(null);
  const isStacked = !useLayoutAt("lg");
  const scrollTo = useScrollToPart();
  const card = useRef<ComponentRef<typeof View>>(null);
  const at = Math.max(
    items.findIndex(({ household }) => household.id === openedId),
    0,
  );
  const open = (id: string | null): void => {
    setOpenedId(id);
    if (isStacked) scrollTo(card);
  };
  return {
    chosen: items[at],
    card,
    open,
    goOn: (): void => open(items[at + 1]?.household.id ?? null),
  };
}

interface CardProps {
  readonly projectId: string;
  readonly home: HomeToCall;
  readonly onSaved: () => void;
}

/** The one call to make now, on the page's ivory card, and the next one once it is written down. */
function CallCard({ projectId, home: { household }, onSaved }: CardProps) {
  // At a desk the list may be read far down when another home is pressed.
  const top = useListTop(household.id);
  return (
    <View ref={top}>
      <Panel tone="ivory" title={household.name} testID="call-beside">
        <HomeCall
          key={household.id}
          projectId={projectId}
          householdId={household.id}
          saveLabel="Save, next home"
          onSaved={onSaved}
        />
      </Panel>
    </View>
  );
}

interface LoadedProps {
  readonly projectId: string;
  readonly calls: ReturnType<typeof useHomesToCall>;
  readonly view: CallsViewOption;
  readonly onShow: (show: HomesToCallShow) => void;
}

/** The list with its figures, and the chosen home's card beside it, or over it on a phone. */
function Loaded({ projectId, calls, view, onShow }: LoadedProps) {
  const { chosen, card, open, goOn } = useChosenHome(calls.items);
  return (
    <PageColumns
      look="close"
      isSideFirst
      main={
        <>
          <Stack gap={4}>
            <ShowChips counts={calls.first?.counts} show={view.value} onShow={onShow} />
            <CallList
              calls={calls}
              view={view}
              chosenId={chosen?.household.id}
              onOpen={({ household }) => open(household.id)}
            />
          </Stack>
          <CallFigures projectId={projectId} />
        </>
      }
      side={
        chosen ? (
          <View ref={card}>
            <CallCard projectId={projectId} home={chosen} onSaved={goOn} />
          </View>
        ) : null
      }
      testID="calls-split"
    />
  );
}

/**
 * The homes of one wedding that somebody has to call, to work through (TW-53, ACalls): why each is on the list, and the
 * call itself beside it, or over it on a phone; under the list, how the homes answered. What is typed stays when the
 * window changes size, as the card is the same one at every width.
 *
 *   <CallsQueue key={projectId} projectId={projectId} />
 */
export function CallsQueue({ projectId }: { readonly projectId: string }) {
  const goToSignIn = useGoToSignIn();
  const [show, setShow] = useState<HomesToCallShow>("now");
  const calls = useHomesToCall(projectId, show, { keepPreviousData: true });
  const view = CALLS_VIEWS.find(({ value }) => value === show) ?? CALLS_VIEWS[0];
  if (calls.isPending || !view) return <TableLoading testID="calls-loading" />;
  if (calls.isError) {
    return (
      <QueryErrorState
        error={calls.error}
        onRetry={calls.refetch}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to see whom to call" }}
      />
    );
  }
  return <Loaded projectId={projectId} calls={calls} view={view} onShow={setShow} />;
}
