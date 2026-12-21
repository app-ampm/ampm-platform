import {
  capitalised,
  formatAmount,
  formatDay,
  formatShortDay,
  internalAmount,
  ratePercentLabel,
  type HotelRateItemUnit,
  type RateCardView,
  type RateItemView,
  type VerificationView,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import {
  rateCardStatusLabel,
  rateCardStatusTone,
  rateItemName,
  verificationSourceLabel,
  type RateItemPlaces,
} from "./hotels-admin.format";

/*
 * The words of a hotel's Rates tab (Admin-Rates): its seasons, the lines of one season, and the checks
 * behind them. No fetching, no rules.
 */

/** The season a page opens on: the first whose prices clients see, else the first old one, else the first. */
export function openingSeason(cards: readonly RateCardView[]): RateCardView | undefined {
  return (
    cards.find(({ status }) => status === "verified") ??
    cards.find(({ status }) => status === "stale") ??
    cards[0]
  );
}

/** The days a season covers: "1 Oct 2026 to 31 Mar 2027", "From 1 Oct 2026"; null without any. */
export function seasonDays({
  validFrom,
  validTo,
}: Pick<RateCardView, "validFrom" | "validTo">): string | null {
  if (validFrom && validTo) return `${formatDay(validFrom)} to ${formatDay(validTo)}`;
  if (validFrom) return `From ${formatDay(validFrom)}`;
  return validTo ? `Until ${formatDay(validTo)}` : null;
}

/** The season's chip: "Checked 2 Nov" once its check is known, else its state in a word. */
export function seasonChip(
  card: Pick<RateCardView, "status" | "verificationId">,
  verifications: readonly VerificationView[],
  now: Date,
): { readonly label: string; readonly tone: StatusTone } {
  const label = rateCardStatusLabel(card.status);
  const checkedAt = verifications.find(({ id }) => id === card.verificationId)?.verifiedAt;
  return {
    label:
      card.status === "verified" && checkedAt
        ? `${label} ${formatShortDay(checkedAt, now)}`
        : label,
    tone: rateCardStatusTone(card.status),
  };
}

const SEASON_NOTE: Record<RateCardView["status"], string> = {
  draft: "Clients see none of this yet. Mark the season as checked to show them its prices.",
  verified: "Clients see these prices on the hotel’s page.",
  stale: "These rates turned old. Check them with the hotel, then mark them as checked.",
  retired: "This season is over, so clients no longer see it. Copy it to price a new one.",
};

/** What the season's state means for its clients. */
export function seasonNote(status: RateCardView["status"]): string {
  return SEASON_NOTE[status];
}

const PER: Record<HotelRateItemUnit, string> = {
  per_night: "a night",
  per_plate: "a plate",
  per_event: "an event",
  percent: "percent",
};

/** What a line's price is for: "a night", "a plate", "an event, at least 50". */
export function ratePer({ unit, minQuantity }: Pick<RateItemView, "unit" | "minQuantity">): string {
  return minQuantity === null ? PER[unit] : `${PER[unit]}, at least ${minQuantity}`;
}

/**
 * A line as its row reads: the room or venue it prices, with its type and what it includes under it; the
 * type alone when it prices neither.
 *
 * @example
 * rateLine(suiteRate, hotel); // { title: "Lake View Suite", detail: "Room rate, with breakfast", … }
 */
export function rateLine(
  item: Pick<RateItemView, "itemType" | "roomCategoryId" | "venueId" | "inclusionsText">,
  places: RateItemPlaces | undefined,
): { readonly title: string; readonly detail: string | null; readonly spoken: string } {
  const { type, place, spoken } = rateItemName(item, places);
  const detail = [place === null ? null : type, item.inclusionsText].filter(Boolean).join(", ");
  return { title: place === null ? type : capitalised(place), detail: detail || null, spoken };
}

/** A line only the team sees, in words: a sum, one sum to another, or "18%". Never for a client's screen. */
export function internalRateText(item: RateItemView): string {
  if (item.unit === "percent") return ratePercentLabel(item);
  const from = formatAmount(internalAmount(item.amount.minor));
  return item.amountMax ? `${from} to ${formatAmount(internalAmount(item.amountMax.minor))}` : from;
}

/** How a check was made: "Checked by phone", "From the hotel’s form". */
export function checkText({ source, status }: Pick<VerificationView, "source" | "status">): string {
  if (source === "hotel_form") return "From the hotel’s form";
  const how = source ? ` by ${verificationSourceLabel(source).toLowerCase()}` : "";
  return `Checked${how}${status === "stale" ? ", now old" : ""}`;
}

/** The dated rates checks, newest first, for the page's Checks card. */
export function ratesChecks(verifications: readonly VerificationView[], now: Date) {
  return verifications
    .flatMap((check) =>
      check.fieldGroup === "rates" && check.verifiedAt !== null
        ? [{ ...check, verifiedAt: check.verifiedAt }]
        : [],
    )
    .sort((a, b) => Date.parse(b.verifiedAt) - Date.parse(a.verifiedAt))
    .map((check) => ({
      key: check.id,
      label: formatShortDay(check.verifiedAt, now),
      title: checkText(check),
      detail: check.notes ?? undefined,
    }));
}
