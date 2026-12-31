import type { HotelDetailView } from "@ampm/core";
import { Card, useBreakpoint } from "@ampm/ui";

import { AskAmpmButton } from "@/features/chat/ask-ampm-button";

import {
  AskAboutDatesButton,
  CompareButton,
  SaveButton,
  type HotelPagePermissions,
} from "./hotel-actions";
import { HotelCosts } from "./hotel-costs";
import { sideRates } from "./hotel-page.format";
import { HotelPriceNote } from "./hotel-price-note";

export interface HotelSideCardProps {
  readonly hotel: HotelDetailView;
  readonly permissions: HotelPagePermissions;
  /** "12 to 14 Feb", when the client has told AMPM. */
  readonly dates: string | null;
}

/** Beside the hotel at a desk, at every tab: what it costs, and asking AMPM to check the dates. */
export function HotelSideCard({ hotel, permissions, dates }: HotelSideCardProps) {
  const { canRequest, canSave } = permissions;
  // The card is 320 wide below 1280, where the longer words would be cut.
  const isNarrow = !useBreakpoint().atLeast("xl");
  return (
    <Card
      tone="paper"
      className="w-80 gap-3 rounded-3xl bg-surface-elevated lg:p-6 xl:w-96 xl:p-7"
      testID="hotel-detail-side"
    >
      <HotelCosts rates={hotel.rates} items={sideRates(hotel.rates)} brief />
      {canRequest ? (
        <AskAboutDatesButton
          hotel={hotel}
          label={`${isNarrow ? "Ask about" : "Ask AMPM to check"} ${dates ?? "my dates"}`}
          className="mt-2 self-stretch"
        />
      ) : null}
      {canSave && !canRequest ? <SaveButton hotel={hotel} className="mt-2 self-stretch" /> : null}
      {canSave ? <CompareButton hotel={hotel} /> : null}
      <HotelPriceNote rates={hotel.rates} />
      <AskAmpmButton about={{ hotelId: hotel.id }} look="link" />
    </Card>
  );
}
