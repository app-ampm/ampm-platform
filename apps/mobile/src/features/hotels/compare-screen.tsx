import { useCompare, useHotelEnquiries, useSavedHotels } from "@ampm/api-client";
import {
  countWord,
  figureText,
  formatShortDayRange,
  HOTEL_COMPARE_MAX,
  HOTEL_COMPARE_MIN,
  type HotelCompareItem,
  type HotelEnquiryClientView,
} from "@ampm/core";
import {
  Button,
  EmptyState,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { DiscoveryTabs } from "@/navigation/discovery-tabs";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useAreaNavigation } from "@/navigation/use-area-navigation";
import { useBackTo } from "@/navigation/use-back-to";
import { useWindowClass } from "@/navigation/use-window-class";

import { latestByHotel } from "../portal/saved-status.format";
import { CompareDesk } from "./compare-desk";
import { ComparePhone } from "./compare-phone";
import { RequestForHotelsButton, useHotelPagePermissions } from "./hotel-actions";
import { compareLines, type CompareLine } from "./hotel-compare.format";
import { DISCOVERY_SIGN_IN } from "./hotels.format";
import { useWeddingFacts } from "./use-wedding-facts";

export interface CompareScreenProps {
  /** The hotel ids to compare, from the saved hotels' selection (the route's `ids` query). */
  readonly ids: readonly string[];
}

/** What both pages draw: the hotels, their lines, and what the client has already asked them. */
export interface ComparePageProps {
  readonly items: readonly HotelCompareItem[];
  /** The compare read carries no media, so the pictures come from the saved list. */
  readonly covers: ReadonlyMap<string, string>;
  readonly lines: readonly CompareLine[];
  readonly enquiries: ReadonlyMap<string, HotelEnquiryClientView>;
  readonly canAsk: boolean;
}

type CompareQuery = ReturnType<typeof useCompare>;

/** The hook only runs for a 2–4 selection; outside that range it never resolves, so both bounds are guarded. */
function inCompareRange(ids: readonly string[]): boolean {
  return ids.length >= HOTEL_COMPARE_MIN && ids.length <= HOTEL_COMPARE_MAX;
}

/** "For 300 guests, 12–14 Feb", from what the client has told AMPM; nothing while they have not. */
function useForWhom(canAsk: boolean): string | undefined {
  const { guests, wedding } = useWeddingFacts(canAsk);
  const from = wedding?.tentativeDateFrom;
  const parts = [
    guests ? `${figureText(guests)} guests` : null,
    from ? formatShortDayRange(from, wedding.tentativeDateTo ?? from, new Date()) : null,
  ].filter(Boolean);
  return parts.length > 0 ? `For ${parts.join(", ")}` : undefined;
}

/**
 * Two to four saved hotels side by side (CP-06, feature 9.4c; App-Compare, Portal-Compare). The ids come
 * from the saved hotels' selection; the server returns only those still saved and in reach, so the result
 * can hold fewer: with fewer than two there is nothing to compare, and the page points back.
 */
export function CompareScreen({ ids }: CompareScreenProps) {
  const back = useBackTo("/hotels/saved");
  const { isWide } = useWindowClass();
  const { canRequest } = useHotelPagePermissions();
  const forWhom = useForWhom(canRequest);
  const compare = useCompare(ids);
  const canAskAll = isWide && compare.isSuccess && compare.data.items.length >= HOTEL_COMPARE_MIN;
  return (
    <Screen
      width="split"
      header={
        <Stack gap={5}>
          <DiscoveryTabs current="compare" />
          <ScreenHeader
            size="display"
            titleClassName="text-3xl md:text-5xl lg:text-5.5xl"
            title="Side by side"
            subtitle={forWhom}
            onBack={isWide ? undefined : back}
            actions={
              canAskAll ? <CompareActions ids={compare.data.items.map(({ id }) => id)} /> : null
            }
          />
        </Stack>
      }
    >
      <CompareBody ids={ids} compare={compare} canAsk={canRequest} />
    </Screen>
  );
}

/** Changing which hotels stand here, and asking about all of them at once (CP-07, W5 slice 5c). */
function CompareActions({ ids }: { readonly ids: readonly string[] }) {
  const { open } = useAreaNavigation();
  const { isWide } = useWindowClass();
  const size = isWide ? "md" : "sm";
  return (
    <Row gap={2.5} wrap justify={isWide ? "end" : "center"}>
      <Button
        variant="secondary"
        size={size}
        onPress={() => open("/hotels/saved")}
        testID="compare-change"
      >
        Choose other hotels
      </Button>
      <RequestForHotelsButton
        hotelIds={ids}
        label={ids.length === 2 ? "Ask about both" : `Ask about all ${countWord(ids.length)}`}
        size={size}
      />
    </Row>
  );
}

interface CompareBodyProps {
  readonly ids: readonly string[];
  readonly compare: CompareQuery;
  readonly canAsk: boolean;
}

function CompareBody({ ids, compare, canAsk }: CompareBodyProps) {
  const { open } = useAreaNavigation();
  const goToSignIn = useGoToSignIn();
  const toSaved = {
    label: "Choose from your saved hotels",
    variant: "primary" as const,
    onPress: () => open("/hotels/saved"),
  };
  if (!inCompareRange(ids))
    return (
      <EmptyState
        title={`Pick ${countWord(HOTEL_COMPARE_MIN)} to ${countWord(HOTEL_COMPARE_MAX)} hotels`}
        description="Choose a few of your saved hotels to see them side by side."
        action={toSaved}
      />
    );
  if (compare.isPending)
    return <Skeleton className="h-96 w-full rounded-3xl" testID="compare-loading" />;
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
  return <ComparePage items={compare.data.items} canAsk={canAsk} />;
}

function ComparePage({ items, canAsk }: Pick<ComparePageProps, "items" | "canAsk">) {
  const { isWide } = useWindowClass();
  const saved = useSavedHotels();
  const enquiries = useHotelEnquiries({}, { enabled: canAsk });
  const covers = new Map(
    saved.items.flatMap(({ hotel }) =>
      hotel.coverUrl ? [[hotel.id, hotel.coverUrl] as const] : [],
    ),
  );
  const page = {
    items,
    covers,
    canAsk,
    lines: compareLines(items, new Date()),
    enquiries: latestByHotel(enquiries.items),
  };
  if (isWide) return <CompareDesk {...page} />;
  return (
    <Stack gap={5}>
      <ComparePhone {...page} />
      <CompareActions ids={items.map(({ id }) => id)} />
    </Stack>
  );
}
