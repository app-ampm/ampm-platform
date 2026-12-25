import type { ReactNode } from "react";

import { useStaffHotel } from "@ampm/api-client";
import type { RateCardView } from "@ampm/core";
import {
  Button,
  EmptyState,
  QueryErrorState,
  Row,
  Screen,
  SegmentedControl,
  Skeleton,
  Stack,
} from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { HotelRecordHeader } from "./hotel-record-header";
import type { RateItemPlaces } from "./hotels-admin.format";
import { RateCardEditSheet } from "./rate-card-edit-sheet";
import { RateCardPanel } from "./rate-card-panel";
import { RateSheets } from "./rate-sheets";
import { RatesNotes } from "./rates-notes";
import { useRatesPage, type RatesPage } from "./use-rates-page";

function RatesLoading() {
  return (
    <Stack gap={4.5} testID="rates-loading">
      <Skeleton className="h-12 w-full rounded-full" />
      <Skeleton className="h-80 w-full rounded-2xl" />
    </Stack>
  );
}

/** For who may add rates: a new season, a copy of the one on the page, and a line to it unless it is over. */
function SeasonTools({ card, page }: { readonly card: RateCardView; readonly page: RatesPage }) {
  const id = `rate-card-${card.id}`;
  if (!page.can.canCreate) return null;
  return (
    <Row gap={2} wrap className="shrink">
      <Button
        variant="secondary"
        size="sm"
        icon="plus"
        onPress={() => page.open({ kind: "new" })}
        testID="rate-card-add"
      >
        New season
      </Button>
      <Button
        variant="secondary"
        size="sm"
        icon="copy"
        onPress={() => page.open({ kind: "duplicate" })}
        testID={`${id}-duplicate`}
      >
        Copy to another season
      </Button>
      {card.status === "retired" ? null : (
        <Button
          variant="secondary"
          size="sm"
          icon="plus"
          onPress={() => page.open({ kind: "item", item: null })}
          testID={`${id}-add-item`}
        >
          Add a line
        </Button>
      )}
    </Row>
  );
}

/** The seasons to choose from, then what can be done with the chosen one. */
function SeasonBar({
  cards,
  card,
  page,
}: {
  readonly cards: readonly RateCardView[];
  readonly card: RateCardView;
  readonly page: RatesPage;
}) {
  return (
    <Row gap={3} align="center" justify="between" wrap>
      <SegmentedControl
        scrollable
        accessibilityLabel="Seasons"
        options={cards.map(({ id, name }) => ({ value: id, label: name }))}
        value={card.id}
        onChange={page.choose}
        testID="rate-seasons"
      />
      <SeasonTools card={card} page={page} />
    </Row>
  );
}

function NoSeasons({ page }: { readonly page: RatesPage }) {
  if (!page.can.canCreate) {
    return (
      <EmptyState
        title="No rates yet"
        description="The hotel team has not added this hotel’s prices."
      />
    );
  }
  return (
    <EmptyState
      title="No rates yet"
      description="Add a season with this hotel’s prices. Clients see none of it until you mark it as checked."
      action={{ label: "New season", onPress: () => page.open({ kind: "new" }) }}
    />
  );
}

interface BodyProps {
  readonly hotelId: string;
  readonly page: RatesPage;
  readonly places: RateItemPlaces | undefined;
}

function HotelRatesBody({ hotelId, page, places }: BodyProps) {
  const { cards, card } = page;
  const goToSignIn = useGoToSignIn();
  if (cards.isPending) return <RatesLoading />;
  if (cards.isError) {
    return (
      <QueryErrorState
        error={cards.error}
        onRetry={() => void cards.refetch()}
        onSignIn={goToSignIn}
        signIn={{
          title: "Sign in to open the rates",
          description: "Your session has ended. Sign in again to continue.",
        }}
      />
    );
  }
  if (!card) return <NoSeasons page={page} />;
  return (
    <Stack gap={4.5}>
      <SeasonBar cards={cards.data} card={card} page={page} />
      <RateCardPanel
        card={card}
        places={places}
        verifications={page.checks.data ?? []}
        can={page.can}
        onOpen={page.open}
      />
      <RateSheets
        hotelId={hotelId}
        card={card}
        sheet={page.sheet}
        onClose={page.close}
        onCreated={page.show}
      />
    </Stack>
  );
}

export interface HotelRatesScreenProps {
  readonly hotelId: string;
  readonly tabBar?: ReactNode;
}

/**
 * A hotel's Rates tab (Admin-Rates, feature 9.2): its seasons, one on the page at a time, with the lines
 * clients see and, in the team-only panel, those they never do. The gold action marks a season as checked,
 * which is what shows its prices to clients. Where the rates came from and the team's notes are staff-only.
 * The Hotel team and the Super Admin change them; Sales, the project manager and Finance read them. Gated
 * server-side.
 *
 *   <HotelRatesScreen hotelId={id} tabBar={<AppTabBar />} />
 */
export function HotelRatesScreen({ hotelId, tabBar }: HotelRatesScreenProps) {
  const hotel = useStaffHotel(hotelId);
  const page = useRatesPage(hotelId);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <HotelRecordHeader
          hotelId={hotelId}
          section="rates"
          hotel={hotel.data}
          actions={
            page.card && page.canCheck ? (
              <Button
                size="sm"
                icon="check"
                onPress={() => page.open({ kind: "verify" })}
                testID={`rate-card-${page.card.id}-verify`}
              >
                Mark as checked
              </Button>
            ) : undefined
          }
        />
      }
    >
      <Stack gap={4.5}>
        <HotelRatesBody hotelId={hotelId} page={page} places={hotel.data} />
        {page.cards.isError ? null : <RatesNotes hotel={hotel.data} checks={page.checks} />}
      </Stack>
      {/* At screen level: the first season is added from the empty page, where there is no other sheet. */}
      <RateCardEditSheet
        hotelId={hotelId}
        open={page.sheet?.kind === "new"}
        card={null}
        onClose={page.close}
        onCreated={page.show}
      />
    </Screen>
  );
}
