import {
  isProposalExpired,
  vendorWorkKey,
  type ClientVendorOption,
  type ClientVendorProposal,
} from "@ampm/core";

/*
 * The vendors a family was sent, taken together by what they are for (CP-26, D-333): for each kind of work there is
 * one to choose, so what is left to do is a question about the work. No words, no fetching.
 */

/** A vendor the family was sent, with every price AMPM has shared for it. */
export interface Offer {
  readonly option: ClientVendorOption;
  /** The newest first. */
  readonly versions: readonly ClientVendorProposal[];
}

/**
 * What a family has to do about one kind of work: choose, agree the price of the one they chose, nothing, or wait
 * while AMPM looks for somebody else.
 */
export type WorkStanding = "choose" | "price" | "settled" | "looking";

/** Everybody sent for one kind of work, for one function or the whole wedding. */
export interface FamilyWork {
  readonly key: string;
  readonly category: ClientVendorOption["category"];
  readonly function: ClientVendorOption["function"];
  readonly standing: WorkStanding;
  /** Whom they chose; null until they have. */
  readonly chosen: Offer | null;
  /** Those they can still choose, whoever is on their shortlist first. */
  readonly open: readonly Offer[];
  /** Those they said no to. */
  readonly declined: readonly Offer[];
}

/** The price that stands for a vendor: the one that waits for their yes, or the one they agreed. */
export const priceOn = ({ versions }: Offer): ClientVendorProposal | null =>
  versions.find(({ standing }) => standing === "waiting" || standing === "accepted") ?? null;

/** The price that waits for their yes, if one does. */
export const waitingPrice = ({ versions }: Offer): ClientVendorProposal | null =>
  versions.find(({ standing }) => standing === "waiting") ?? null;

/** Whether a price that waits is past its last day, so only a new one can be agreed. */
export const hasPriceEnded = ({ standing, validUntil }: ClientVendorProposal, now: Date): boolean =>
  standing === "waiting" && isProposalExpired(validUntil, now);

export const isShortlisted = ({ option }: Offer): boolean =>
  option.standing === "open" && option.answer?.decision === "shortlisted";

function standingOf(chosen: Offer | null, open: readonly Offer[]): WorkStanding {
  if (chosen) return waitingPrice(chosen) ? "price" : "settled";
  return open.length > 0 ? "choose" : "looking";
}

function workOf(key: string, offers: readonly Offer[]): FamilyWork | null {
  const [first] = offers;
  if (!first) return null;
  const standingAt = (standing: ClientVendorOption["standing"]): readonly Offer[] =>
    offers.filter(({ option }) => option.standing === standing);
  const chosen = standingAt("booked")[0] ?? standingAt("chosen")[0] ?? null;
  const open = standingAt("open");
  const { category, function: at } = first.option;
  return {
    key,
    category,
    function: at,
    standing: standingOf(chosen, open),
    chosen,
    open: [...open].sort((a, b) => Number(isShortlisted(b)) - Number(isShortlisted(a))),
    declined: standingAt("declined"),
  };
}

/** The soonest day a yes to one of its prices is wanted by; null while none is asked for. */
export function answerDay({ open, chosen }: Pick<FamilyWork, "open" | "chosen">): string | null {
  const days = [...open, ...(chosen ? [chosen] : [])]
    .map((offer) => waitingPrice(offer)?.approval.answerBy)
    .filter((day) => day !== undefined);
  return days.sort()[0] ?? null;
}

/**
 * Whether there is something in it for this reader to do: choose, or say yes to the price of the one chosen. Never for
 * one who only looks, or while their wedding is on hold.
 */
export function needsReader({ standing, open, chosen }: FamilyWork): boolean {
  if (standing === "choose") return open.some(({ option }) => option.canDecide);
  return standing === "price" && (chosen && waitingPrice(chosen)?.approval.canDecide) === true;
}

const FIRST: readonly WorkStanding[] = ["choose", "price", "looking", "settled"];
/** After every day that is asked for. */
const NO_DAY = "9999-12-31";

/** What needs them first, and of that what is wanted soonest. */
const byNeed = (a: FamilyWork, b: FamilyWork): number =>
  FIRST.indexOf(a.standing) - FIRST.indexOf(b.standing) ||
  (answerDay(a) ?? NO_DAY).localeCompare(answerDay(b) ?? NO_DAY);

/** Every vendor the family was sent, each with its own prices. */
export const offersOf = (
  options: readonly ClientVendorOption[],
  prices: readonly ClientVendorProposal[],
): readonly Offer[] =>
  options.map((option) => ({
    option,
    versions: prices.filter(({ optionId }) => optionId === option.id),
  }));

/**
 * What the family was sent, by what it is for: what needs them first and soonest, then the rest, in the server's order. Those
 * AMPM took back are left out, and with them a work nobody else was sent for.
 *
 * @example
 * familyWorks(offersOf(options, prices)).filter(({ standing }) => standing === "choose").length; // 1
 */
export function familyWorks(offers: readonly Offer[]): readonly FamilyWork[] {
  const byWork = new Map<string, Offer[]>();
  for (const offer of offers) {
    if (offer.option.standing === "withdrawn") continue;
    const key = vendorWorkKey(offer.option);
    byWork.set(key, [...(byWork.get(key) ?? []), offer]);
  }
  return [...byWork]
    .map(([key, sent]) => workOf(key, sent))
    .filter((work) => work !== null)
    .sort(byNeed);
}

/** Fewer than this on a shortlist and there is nothing to compare. */
const TO_COMPARE = 2;

/** Those side by side to choose from: the shortlist once it has two, until then everybody still open. */
export function comparedOffers({ open }: Pick<FamilyWork, "open">): readonly Offer[] {
  const shortlist = open.filter(isShortlisted);
  return shortlist.length >= TO_COMPARE ? shortlist : open;
}

/** The card a phone shows: the one last looked at, else the first not on the shortlist yet. */
export const cardOf = ({ open }: Pick<FamilyWork, "open">, optionId: string): Offer | undefined =>
  open.find(({ option }) => option.id === optionId) ??
  open.find((offer) => !isShortlisted(offer)) ??
  open[0];

/** Which card comes after an answer about this one: the next not on the shortlist, back round to the first. */
export function cardAfter(
  { open }: Pick<FamilyWork, "open">,
  { option }: Offer,
): Offer | undefined {
  const at = open.findIndex((offer) => offer.option.id === option.id);
  const round = [...open.slice(at + 1), ...open.slice(0, Math.max(at, 0))];
  return round.find((offer) => !isShortlisted(offer));
}
