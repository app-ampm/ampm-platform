import type { ReactNode } from "react";

import { useStaffHotel } from "@ampm/api-client";
import type { HotelStaffDetail, RateCardView } from "@ampm/core";
import { EmptyState, QueryErrorState, Screen, SegmentedControl, Skeleton, Stack } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { useGoToSignIn } from "@/navigation/sign-in";

import { HotelStillThere } from "./hotel-gone";
import { HotelRecordHeader } from "./hotel-record-header";
import { RateCardEditSheet } from "./rate-card-edit-sheet";
import { RateCardPanel } from "./rate-card-panel";
import { ratesFor } from "./rate-lines.format";
import { RateSheets } from "./rate-sheets";
import { RatesNotes } from "./rates-notes";
import { useRatesPage, type RatesPage } from "./use-rates-page";

function RatesLoading() {
  return (
    <Stack gap={6} testID="rates-loading">
      <Skeleton className="h-9 w-64 rounded-md" />
      <Skeleton className="h-80 w-full rounded-md" />
    </Stack>
  );
}

/** The seasons to choose from, once there is more than one. */
function SeasonBar({ page, card }: { readonly page: RatesPage; readonly card: RateCardView }) {
  const cards = page.cards.data ?? [];
  if (cards.length < 2) return null;
  return (
    <SegmentedControl
      scrollable
      accessibilityLabel="Seasons"
      options={cards.map(({ id, name }) => ({ value: id, label: name }))}
      value={card.id}
      onChange={page.choose}
      testID="rate-seasons"
    />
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
      action={{
        label: "New season",
        onPress: () => page.open({ kind: "new" }),
        variant: "primary",
      }}
    />
  );
}

interface BodyProps {
  readonly hotelId: string;
  readonly page: RatesPage;
  readonly hotel: HotelStaffDetail | undefined;
}

/** The season on the page with its lines, or the way to the first one. */
function Season({ page, hotel }: Omit<BodyProps, "hotelId">) {
  const { checks, card } = page;
  if (!card) return <NoSeasons page={page} />;
  return (
    <Stack gap={5}>
      <SeasonBar card={card} page={page} />
      <RateCardPanel
        card={card}
        places={hotel}
        verifications={checks.data ?? []}
        can={page.can}
        onOpen={page.open}
      />
    </Stack>
  );
}

function HotelRatesBody({ hotelId, page, hotel }: BodyProps) {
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
  return (
    <>
      <PageColumns
        look="close"
        ratio={1.9}
        main={<Season page={page} hotel={hotel} />}
        side={
          <RatesNotes
            hotel={hotel}
            card={card}
            checks={page.checks}
            onVerify={page.canCheck ? () => page.open({ kind: "verify" }) : undefined}
          />
        }
        testID="rates-split"
      />
      {card ? (
        <RateSheets
          hotelId={hotelId}
          card={card}
          sheet={page.sheet}
          onClose={page.close}
          onCreated={page.show}
        />
      ) : null}
    </>
  );
}

export interface HotelRatesScreenProps {
  readonly hotelId: string;
  readonly tabBar?: ReactNode;
}

/**
 * A hotel's Rates tab (ARateCard, feature 9.2): its seasons, one on the page at a time, with the lines
 * clients see and, in the team-only panel, those they never do; beside them how old they are. The ivory card marks a
 * season as checked, which is what shows its prices to clients. Where the rates came from and the team's notes are
 * staff-only. The Hotel team and the Super Admin change them; Sales, the project manager and Finance read them. Gated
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
          line={page.card ? ratesFor(page.card) : undefined}
        />
      }
    >
      <HotelStillThere hotel={hotel}>
        <HotelRatesBody hotelId={hotelId} page={page} hotel={hotel.data} />
      </HotelStillThere>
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
