import {
  ARTIST_FEE_MOST,
  CLOCK_TIME,
  indiaClock,
  indiaDay,
  indiaMoment,
  isIsoDate,
  moneyFromRupees,
  type ArtistBooking,
  type ArtistCreateInput,
  type ArtistUpdateRequest,
  type DayFunction,
  type WeddingProduction,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { rupeesFault } from "@/features/wedding-budget/budget-line-form";

/* What the form for an act holds and sends (TW-64, D-405). Its times are India's, as its function's are. No fetching. */

/** No vendor of the wedding brings it: a choice like the others. */
export const NO_VENDOR = "none";

/** The function an act is for, and the act itself, or "new" for one more. */
export interface ActTarget {
  readonly function: DayFunction;
  readonly act: ArtistBooking | "new";
}

export interface ActDraft {
  readonly performance: string;
  readonly artistName: string;
  /** The option of the vendor that brings them, or `NO_VENDOR`. */
  readonly vendor: string;
  readonly day: string;
  readonly from: string;
  readonly until: string;
  readonly hospitality: string;
  readonly travel: string;
}

export const ACT_LABELS = {
  performance: "What is performed",
  day: "The day",
  from: "From",
  until: "Until",
} as const;
export type ActField = keyof typeof ACT_LABELS;
export const ACT_FIELD_ORDER = Object.keys(ACT_LABELS) as readonly ActField[];
export type ActErrors = Readonly<Record<ActField, string | undefined>>;

const DAY_MS = 24 * 60 * 60 * 1000;
const clockOf = (iso: string | null): string => (iso ? indiaClock(iso) : "");

/** The act a target names; null for one more, or while its sheet is closed. */
export const actOf = (target: ActTarget | null): ArtistBooking | null =>
  target === null || target.act === "new" ? null : target.act;

/** What the form opens on; a new act is on its function's own day. */
export function draftFromAct(target: ActTarget | null): ActDraft {
  const act = actOf(target);
  return {
    performance: act?.performance ?? "",
    artistName: act?.artistName ?? "",
    vendor: act?.vendor?.optionId ?? NO_VENDOR,
    day: act?.startsAt ? indiaDay(new Date(act.startsAt)) : (target?.function.functionDate ?? ""),
    from: clockOf(act?.startsAt ?? null),
    until: clockOf(act?.endsAt ?? null),
    hospitality: act?.hospitality ?? "",
    travel: act?.travel ?? "",
  };
}

/** The wedding's vendors, the one chosen now though it is on the wedding no more, or none of them. */
export function vendorOptions(
  vendors: WeddingProduction["vendors"],
  now: ArtistBooking["vendor"],
): readonly SelectOption<string>[] {
  const isGone = now !== null && !vendors.some(({ optionId }) => optionId === now.optionId);
  return [
    { value: NO_VENDOR, label: "No vendor" },
    ...vendors.map(({ optionId, name, category }) => ({
      value: optionId,
      label: name,
      description: category,
    })),
    ...(isGone ? [{ value: now.optionId, label: now.name }] : []),
  ];
}

const clockFault = (time: string): string | undefined =>
  time.trim() === "" || CLOCK_TIME.test(time) ? undefined : "Enter a time, such as 22:30";

export function actErrors({ performance, day, from, until }: ActDraft): ActErrors {
  const isMissing = from.trim() === "" && until.trim() !== "";
  return {
    performance: withoutNul(performance).trim() === "" ? "Say what is performed" : undefined,
    day: from.trim() !== "" && !isIsoDate(day) ? "Choose the day" : undefined,
    from: isMissing ? "Say when it starts too" : clockFault(from),
    until: clockFault(until),
  };
}

/** From and until as they are sent: a set that ends by a clock before its own start ends the day after. */
function slotSent({ day, from, until }: ActDraft) {
  if (from.trim() === "") return { startsAt: null, endsAt: null };
  const start = indiaMoment(day, from);
  if (until.trim() === "") return { startsAt: start.toISOString(), endsAt: null };
  const sameDay = indiaMoment(day, until).getTime();
  const end = new Date(sameDay > start.getTime() ? sameDay : sameDay + DAY_MS);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
}

const textSent = (value: string): string | null => textOrNull(withoutNul(value));
export const chosenVendor = (vendor: string): string | null =>
  vendor === NO_VENDOR ? null : vendor;

/** What a new act sends, once the draft has passed its checks. */
export const actBody = (draft: ActDraft): Omit<ArtistCreateInput, "functionId"> => ({
  performance: withoutNul(draft.performance).trim(),
  artistName: textSent(draft.artistName),
  vendorOptionId: chosenVendor(draft.vendor),
  ...slotSent(draft),
  hospitality: textSent(draft.hospitality),
  travel: textSent(draft.travel),
});

/** Only what an edit changed. */
export const actChanges = (draft: ActDraft, opened: ActDraft): ArtistUpdateRequest =>
  changedEntries(actBody(draft), actBody(opened));

/** What is wrong with what an act is paid: nothing written is fine. */
export function feeFault(text: string): string | undefined {
  const fee = moneyFromRupees(text);
  return (
    rupeesFault(text, "fee") ??
    (fee && fee.minor > ARTIST_FEE_MOST ? "That is more than an act is paid" : undefined)
  );
}
