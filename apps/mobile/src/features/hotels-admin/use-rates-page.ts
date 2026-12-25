import { useState } from "react";

import { useHotelRateCards, useHotelVerifications } from "@ampm/api-client";
import type { RateCardView } from "@ampm/core";

import { openingSeason } from "./rate-lines.format";
import type { RateSheet } from "./rate-sheets";
import { useHotelRecordPermissions } from "./use-hotel-record-permissions";

/**
 * What the Rates tab holds: the hotel's seasons and checks, which season is on the page, what the person may
 * do with it, and what is open over it. A season that has gone gives way to the opening one.
 *
 *   const page = useRatesPage(hotelId);
 */
export function useRatesPage(hotelId: string) {
  const cards = useHotelRateCards(hotelId);
  const checks = useHotelVerifications(hotelId);
  const { rates, canCheckRates } = useHotelRecordPermissions();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [sheet, setSheet] = useState<RateSheet | null>(null);
  const all = cards.data ?? [];
  const card = all.find(({ id }) => id === chosenId) ?? openingSeason(all);
  return {
    cards,
    checks,
    card,
    can: rates,
    /** A season still to check, or one that turned old, may be marked as checked. */
    canCheck: canCheckRates && (card?.status === "draft" || card?.status === "stale"),
    choose: setChosenId,
    show: ({ id }: RateCardView): void => setChosenId(id),
    sheet,
    open: setSheet,
    close: (): void => setSheet(null),
  };
}

export type RatesPage = ReturnType<typeof useRatesPage>;
