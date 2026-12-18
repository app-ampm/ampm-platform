import type { RateCardDuplicateRequest, RateCardView } from "@ampm/core";

import { validateRateCard, type RateCardErrors } from "./rate-cards.form";

/** The duplicate sheet's fields: the new card's name and season, as typed. */
export interface SeasonDraft {
  readonly name: string;
  readonly validFrom: string;
  readonly validTo: string;
}

// A season's year, alone ("2026") or as a span ("2026-27", "2026/2027", "2026–27", "2026—27").
const SEASON_YEAR = /\b(\d{4})(?:(\s?[-–—/]\s?)(\d{4}|\d{2}))?\b/g;

/**
 * The next season's name: every year in it moves on one ("Wedding season 2026-27" → "Wedding season
 * 2027-28"); a name with no year gets " (next season)", so the copy never takes the source's name.
 */
export function nextSeasonName(name: string): string {
  let found = false;
  const next = name.replace(SEASON_YEAR, (_match, year: string, sep?: string, end?: string) => {
    found = true;
    const start = String(Number(year) + 1);
    if (!sep || !end) return start;
    const after =
      end.length === 2 ? String((Number(end) + 1) % 100).padStart(2, "0") : String(Number(end) + 1);
    return `${start}${sep}${after}`;
  });
  return found ? next : `${name} (next season)`;
}

/** A date a year on ("2026-10-01" → "2027-10-01"); 29 February becomes the 28th. Empty when none. */
export function nextSeasonDate(date: string | null): string {
  if (!date) return "";
  const [year, month, day] = date.split("-");
  if (!year || !month || !day) return "";
  const leapDay = month === "02" && day === "29";
  return `${Number(year) + 1}-${month}-${leapDay ? "28" : day}`;
}

/** What the duplicate sheet opens with: the source's name and season, a year on. */
export function duplicateDraft(card: RateCardView): SeasonDraft {
  return {
    name: nextSeasonName(card.name),
    validFrom: nextSeasonDate(card.validFrom),
    validTo: nextSeasonDate(card.validTo),
  };
}

/** The card form's own rules: a name, and dates that parse and run forwards. */
export function validateSeason(draft: SeasonDraft): RateCardErrors {
  return validateRateCard({ ...draft, source: "", internalNotes: "" });
}

export function buildDuplicateBody(draft: SeasonDraft): RateCardDuplicateRequest {
  const date = (value: string) => (value.trim() === "" ? null : value.trim());
  return {
    name: draft.name.trim(),
    validFrom: date(draft.validFrom),
    validTo: date(draft.validTo),
  };
}

/** The toast after a duplicate: the new draft, and any items left behind with their removed room. */
export function duplicatedToast(
  name: string,
  skipped: number,
): { title: string; description?: string } {
  const title = `${name} added as a draft`;
  if (skipped === 0) return { title };
  const items = skipped === 1 ? "1 item was" : `${skipped} items were`;
  return { title, description: `${items} left out: the room or venue it priced was removed.` };
}
