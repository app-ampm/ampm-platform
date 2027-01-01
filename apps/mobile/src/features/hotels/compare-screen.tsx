import { useState } from "react";

import { useCompare, useSavedHotels } from "@ampm/api-client";
import {
  countWord,
  figureText,
  formatShortDayRange,
  HOTEL_COMPARE_MAX,
  HOTEL_COMPARE_MIN,
  listInWords,
  type HotelCompareItem,
  type WeddingDetailsView,
} from "@ampm/core";
import {
  Button,
  EmptyState,
  Icon,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useAreaNavigation } from "@/navigation/use-area-navigation";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { latestByHotel } from "../portal/saved-status.format";
import { isAsked } from "./compare-action";
import { CompareDesk } from "./compare-desk";
import { ComparePhone } from "./compare-phone";
import { RequestForHotelsButton, useHotelPagePermissions } from "./hotel-actions";
import { compareGroups, onlyDifferences } from "./hotel-compare.format";
import { DISCOVERY_SIGN_IN } from "./hotels.format";
import { SavedHotelNoteSheet } from "./saved-hotel-note-sheet";
import { useSavedNoteEditor } from "./use-saved-hotel-controls";
import { useWeddingFacts } from "./use-wedding-facts";

export interface CompareScreenProps {
  /** The hotel ids to compare, from the saved hotels' selection (the route's `ids` query). */
  readonly ids: readonly string[];
}

type CompareQuery = ReturnType<typeof useCompare>;

/** The hook only runs for a 2–4 selection; outside that range it never resolves, so both bounds are guarded. */
function inCompareRange(ids: readonly string[]): boolean {
  return ids.length >= HOTEL_COMPARE_MIN && ids.length <= HOTEL_COMPARE_MAX;
}

/** "For 300 guests, 12 to 14 February", from what the client has told AMPM; nothing while they have not. */
function forWhom(
  guests: number | null,
  wedding: WeddingDetailsView | undefined,
): string | undefined {
  const from = wedding?.tentativeDateFrom;
  const parts = [
    guests ? `${figureText(guests)} guests` : null,
    from ? formatShortDayRange(from, wedding.tentativeDateTo ?? from, new Date()) : null,
  ].filter(Boolean);
  return parts.length > 0 ? `For ${parts.join(", ")}` : undefined;
}

/** What the client has kept and asked of the hotels on the page; the compare read itself carries neither. */
function useCompareFacts(canAsk: boolean) {
  const { guests, wedding, enquiries } = useWeddingFacts(canAsk);
  const saved = useSavedHotels();
  return {
    forWhom: forWhom(guests, wedding),
    guests,
    enquiries: latestByHotel(enquiries),
    entries: saved.items,
    saved: new Map(saved.items.map((entry) => [entry.hotel.id, entry] as const)),
  };
}

type CompareFacts = ReturnType<typeof useCompareFacts>;

/**
 * Two to four saved hotels side by side (CP-06, feature 9.4c; ACompare). The ids come
 * from the saved hotels' selection; the server returns only those still saved and in reach, so the result
 * can hold fewer: with fewer than two there is nothing to compare, and the page points back.
 */
export function CompareScreen({ ids }: CompareScreenProps) {
  const back = useBackTo("/hotels/saved");
  const { isWide } = useWindowClass();
  const { canRequest } = useHotelPagePermissions();
  const facts = useCompareFacts(canRequest);
  const notes = useSavedNoteEditor();
  const compare = useCompare(ids);
  const items =
    compare.isSuccess && compare.data.items.length >= HOTEL_COMPARE_MIN ? compare.data.items : [];
  const hasActions = items.length > 0;
  return (
    <Screen
      width="wide"
      header={
        <Stack gap={1}>
          <BackLink label="Saved hotels" onPress={back} />
          <ScreenHeader
            size="hero"
            title="Side by side"
            subtitle={facts.forWhom}
            actions={
              isWide && hasActions ? (
                <DeskActions items={items} enquiries={facts.enquiries} />
              ) : null
            }
          />
        </Stack>
      }
      footer={
        !isWide && hasActions && canRequest ? (
          <PhoneFoot items={items} enquiries={facts.enquiries} />
        ) : undefined
      }
    >
      <CompareBody
        ids={ids}
        compare={compare}
        facts={facts}
        canAsk={canRequest}
        onEditNote={notes.start}
      />
      <SavedHotelNoteSheet entries={facts.entries} editor={notes} />
    </Screen>
  );
}

interface AskProps {
  readonly items: readonly HotelCompareItem[];
  readonly enquiries: CompareFacts["enquiries"];
}

/** The hotels nobody has asked yet, and what the button that asks them says. */
function toAsk({ items, enquiries }: AskProps) {
  const open = items.filter(({ id }) => !isAsked(enquiries.get(id)));
  const count = countWord(open.length);
  const all = open.length === 2 ? "Ask about both" : `Ask about all ${count}`;
  const others = open.length === 1 ? "Ask about the other one" : `Ask about the other ${count}`;
  return {
    hotelIds: open.map(({ id }) => id),
    label: open.length === items.length ? all : others,
    asked: items.filter(({ id }) => isAsked(enquiries.get(id))),
  };
}

/** Changing which hotels stand here, and asking those not asked yet at once (CP-07, W5 slice 5c). */
function DeskActions(props: AskProps) {
  const { link } = useAreaNavigation();
  const { hotelIds, label } = toAsk(props);
  return (
    <>
      <Button variant="secondary" {...link("/hotels/saved")} testID="compare-change">
        Choose hotels
      </Button>
      <RequestForHotelsButton hotelIds={hotelIds} label={label} isMain />
    </>
  );
}

/** At a phone's foot: which were asked already, and the button for the rest. */
function PhoneFoot(props: AskProps) {
  const { hotelIds, label, asked } = toAsk(props);
  return (
    <Stack gap={2.5} className="flex-1">
      {asked.length > 0 ? (
        <Row gap={2.5} align="start">
          <Icon name="message" size="sm" tone="accent" className="mt-0.5" />
          <Text variant="bodySmall" tone="accent" className="shrink">
            {`You have asked ${listInWords(asked.map(({ name }) => name))}.`}
          </Text>
        </Row>
      ) : null}
      <RequestForHotelsButton
        hotelIds={hotelIds}
        label={label}
        isMain
        className="min-h-14 w-full"
      />
    </Stack>
  );
}

interface CompareBodyProps {
  readonly ids: readonly string[];
  readonly compare: CompareQuery;
  readonly facts: CompareFacts;
  readonly canAsk: boolean;
  readonly onEditNote: (entryId: string) => void;
}

function CompareBody({ ids, compare, ...page }: CompareBodyProps) {
  const { link } = useAreaNavigation();
  const goToSignIn = useGoToSignIn();
  const toSaved = {
    label: "Choose from your saved hotels",
    variant: "primary" as const,
    ...link("/hotels/saved"),
  };
  if (!inCompareRange(ids))
    return (
      <EmptyState
        title={`Pick ${countWord(HOTEL_COMPARE_MIN)} to ${countWord(HOTEL_COMPARE_MAX)} hotels`}
        description="Choose a few of your saved hotels to see them side by side."
        action={toSaved}
      />
    );
  if (compare.isPending) return <Skeleton className="h-96 w-full" testID="compare-loading" />;
  if (compare.isError)
    return (
      <QueryErrorState
        error={compare.error}
        onRetry={() => void compare.refetch()}
        onSignIn={goToSignIn}
        signIn={DISCOVERY_SIGN_IN}
      />
    );
  if (compare.data.items.length < HOTEL_COMPARE_MIN)
    return (
      <EmptyState
        icon="heart"
        title="These hotels are no longer all saved"
        description="Only saved hotels can stand side by side. Save them again, or choose others."
        action={toSaved}
      />
    );
  return <ComparePage items={compare.data.items} {...page} />;
}

interface ComparePageBodyProps extends Omit<CompareBodyProps, "ids" | "compare"> {
  readonly items: readonly HotelCompareItem[];
}

function ComparePage({ items, facts, canAsk, onEditNote }: ComparePageBodyProps) {
  const { isWide } = useWindowClass();
  const [isOnly, setIsOnly] = useState(false);
  const groups = compareGroups(items);
  const page = {
    items,
    saved: facts.saved,
    enquiries: facts.enquiries,
    guests: facts.guests,
    groups: isOnly ? onlyDifferences(groups) : groups,
    canAsk,
    onEditNote,
    differences: { isOnly, onChange: setIsOnly },
  };
  return isWide ? <CompareDesk {...page} /> : <ComparePhone {...page} />;
}
