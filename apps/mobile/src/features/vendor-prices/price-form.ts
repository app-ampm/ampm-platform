import {
  hasDayPassed,
  isIsoDate,
  marginPercent,
  MAX_VENDOR_INCLUSIONS,
  moneyFromRupees,
  rupeesFromMinor,
  type VendorOptionItem,
  type VendorProposalCreateInput,
  type VendorProposalItem,
  type VendorProposalUpdateRequest,
  type VendorQuote,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { rupeesFault } from "@/features/wedding-budget/budget-line-form";

/*
 * What the form for a version of a vendor's price holds and sends (TW-39, D-332). A new version starts from the last
 * one and from the vendor's newest quote. Amounts are typed in rupees. No fetching, no rendering.
 */

/** What the sheet is opened for: a draft to change, or a version to begin. */
export interface PriceTarget {
  readonly option: VendorOptionItem;
  /** The version to change, or the one a new version starts from; none for a vendor's first. */
  readonly version: VendorProposalItem | undefined;
  readonly isNew: boolean;
  readonly quotes: readonly VendorQuote[];
}

/** The choice that a price is built on no quote. */
export const NO_QUOTE = "none";

const INCLUSION_MAX = 300;

export interface PriceDraft {
  readonly title: string;
  readonly amount: string;
  /** What is in the price, one on each line. */
  readonly inclusions: string;
  readonly description: string;
  readonly validUntil: string;
  readonly quoteId: string;
  readonly cost: string;
}

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const PRICE_LABELS = {
  title: "What it’s for",
  amount: "The family pays",
  inclusions: "What’s in the price",
  validUntil: "Good until",
  cost: "Our cost",
} as const;
export type PriceField = keyof typeof PRICE_LABELS;
export const PRICE_FIELD_ORDER = Object.keys(PRICE_LABELS) as readonly PriceField[];
export type PriceErrors = Readonly<Record<PriceField, string | undefined>>;

const rupees = (amount: { readonly minor: number } | null): string =>
  amount ? rupeesFromMinor(amount.minor) : "";

/** What a version says of AMPM's side of it; nothing for who may not read that. */
function costOf(version: VendorProposalItem | undefined) {
  if (!version || !("cost" in version)) return { quoteId: NO_QUOTE, cost: "" };
  return { quoteId: version.quote?.id ?? NO_QUOTE, cost: rupees(version.cost) };
}

const isUsable = ({ standing }: VendorQuote): boolean => standing === "current";

export function draftFromTarget(target: PriceTarget | null): PriceDraft {
  const { option, version, isNew = true, quotes = [] } = target ?? {};
  const latest = quotes.find(isUsable);
  const stored = costOf(version);
  // A quote that came since the last version is what the next one is built on.
  const isNewer = isNew && latest !== undefined && latest.id !== stored.quoteId;
  return {
    title: version?.title ?? option?.category.name ?? "",
    amount: rupees(version?.amount ?? null),
    inclusions: version?.inclusions.join("\n") ?? "",
    description: version?.description ?? "",
    validUntil: isNew ? "" : (version?.validUntil ?? ""),
    ...(isNewer ? { quoteId: latest.id, cost: rupees(latest.amount) } : stored),
  };
}

/** Choosing a quote brings its amount with it as the cost; choosing none leaves the cost as it is. */
export function withQuote(quoteId: string, quotes: readonly VendorQuote[]): Partial<PriceDraft> {
  const quote = quotes.find(({ id }) => id === quoteId);
  return quote ? { quoteId, cost: rupees(quote.amount) } : { quoteId };
}

const linesOf = (text: string): string[] =>
  withoutNul(text)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");

function inclusionsFault(text: string): string | undefined {
  const lines = linesOf(text);
  if (lines.length > MAX_VENDOR_INCLUSIONS)
    return `Keep to ${MAX_VENDOR_INCLUSIONS}, one on each line`;
  return lines.some((line) => line.length > INCLUSION_MAX)
    ? `At most ${INCLUSION_MAX} characters on each line`
    : undefined;
}

function lastDayFault(day: string, now: Date): string | undefined {
  if (day === "") return undefined;
  if (!isIsoDate(day)) return "Choose a day, or leave it empty";
  return hasDayPassed(day, now) ? "That day has already passed" : undefined;
}

export function checkPrice(draft: PriceDraft, now: Date): PriceErrors {
  return {
    title: textOrNull(withoutNul(draft.title)) === null ? "Say what it is for" : undefined,
    amount: rupeesFault(draft.amount, "amount", true),
    inclusions: inclusionsFault(draft.inclusions),
    validUntil: lastDayFault(draft.validUntil, now),
    cost: rupeesFault(draft.cost, "cost"),
  };
}

/** What a version says, once the draft has passed its checks; its cost only from who may set it. */
const bodyOf = (draft: PriceDraft, setsCost: boolean) => ({
  title: withoutNul(draft.title).trim(),
  description: textOrNull(withoutNul(draft.description)),
  inclusions: linesOf(draft.inclusions),
  amount: moneyFromRupees(draft.amount) ?? ({ minor: 0, currency: "INR" } as const),
  validUntil: draft.validUntil || null,
  ...(setsCost
    ? {
        cost: draft.cost.trim() === "" ? null : moneyFromRupees(draft.cost),
        quoteId: draft.quoteId === NO_QUOTE ? null : draft.quoteId,
      }
    : {}),
});

/** What beginning a version sends. */
export const priceBody = (
  draft: PriceDraft,
  optionId: string,
  setsCost: boolean,
): VendorProposalCreateInput => ({ optionId, ...bodyOf(draft, setsCost) });

/** What an edit sends: only what changed since the sheet opened. */
export const priceChanges = (
  draft: PriceDraft,
  target: PriceTarget,
  setsCost: boolean,
): VendorProposalUpdateRequest =>
  changedEntries(bodyOf(draft, setsCost), bodyOf(draftFromTarget(target), setsCost));

/** What the typed amounts would leave AMPM, in percent; null until both are there. */
export function marginOf({ amount, cost }: Pick<PriceDraft, "amount" | "cost">): number | null {
  const [price, costs] = [moneyFromRupees(amount), moneyFromRupees(cost)];
  return price && costs ? marginPercent(price, costs) : null;
}
