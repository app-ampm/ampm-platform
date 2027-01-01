import {
  capitalised,
  clientAmount,
  countWord,
  formatAmount,
  formatNearDay,
  formatShortAmount,
  listInWords,
  type ClientVendorOption,
  type ClientVendorProposal,
} from "@ampm/core";
import type { StatusChipProps } from "@ampm/ui";

import { dueLabel } from "@/features/approvals/approvals.format";
import { WHOLE_WEDDING } from "@/features/wedding-budget/budget.format";

import { answerDay, priceOn, waitingPrice, type FamilyWork, type Offer } from "./family-works";

/* What a family reads about the vendors AMPM sent them (CP-26, CP-27, D-333). No fetching. */

/** What a vendor that is not there means, or one of another wedding: the server never says which. */
export const VENDOR_NOT_HERE = {
  title: "This isn’t on your wedding",
  description: "We may have taken it back, or the link is an old one.",
} as const;

export const VENDORS_LINE = "AMPM works with every vendor for you. You only choose.";

/** Each kind of work as a question, by a word in the category's name (App-Vendors). */
const QUESTIONS: readonly (readonly [RegExp, string])[] = [
  [/photo/, "takes the photos"],
  [/video|film/, "films it"],
  [/cater|food/, "cooks"],
  [/d[eé]cor|flower|floral/, "does the décor"],
  [/sound|light/, "does the sound and light"],
  // Before the artists: a henna or make-up artist is one by name.
  [/henna|mehendi|mehndi/, "does the henna"],
  [/make-?up|hair/, "does the make-up"],
  [/artist|music|band|dj/, "performs"],
  [/transport|car\b|cab/, "drives"],
];

/** "takes the photos", "does the special effects"; for one with no words of its own, "does this". */
function doing(category: string): string {
  const name = category.toLowerCase();
  if (name === "other") return "does this";
  return QUESTIONS.find(([words]) => words.test(name))?.[1] ?? `does the ${name}`;
}

/** A kind of work on its chip, with the function where the same work is wanted at more than one. */
export function workName(work: FamilyWork, works: readonly FamilyWork[]): string {
  const isAlone = works.filter(({ category }) => category.id === work.category.id).length === 1;
  return isAlone || !work.function ? work.category.name : workLine(work);
}

/** Over those to choose from: "Who takes the photos?" */
export const whoQuestion = ({ category }: Pick<FamilyWork, "category">): string =>
  `Who ${doing(category.name)}?`;

/** Over the page they are compared on: "Choose who takes the photos". */
export const chooseTitle = ({ category }: Pick<FamilyWork, "category">): string =>
  `Choose who ${doing(category.name)}`;

type ForWhat = Pick<ClientVendorOption, "category" | "function">;

/** "Décor, Mehendi"; "Photography, the whole wedding". */
export const workLine = ({ category, function: at }: ForWhat): string =>
  `${category.name}, ${at ? at.name : WHOLE_WEDDING.toLowerCase()}`;

/** Under a vendor's name: what they are for, and that AMPM would choose them while there is a choice. */
export const vendorAbout = (option: ClientVendorOption): string =>
  `${workLine(option)}.${option.isPick && option.standing === "open" ? " Our pick for you." : ""}`;

/** What it is for alone, under a title that says the work: "For the whole wedding", "For Sangeet, 13 February". */
export const forLine = ({ function: at }: Pick<ForWhat, "function">, now: Date): string =>
  at
    ? `For ${at.name}, ${formatNearDay(at.functionDate, now)}`
    : `For ${WHOLE_WEDDING.toLowerCase()}`;

const plural = (count: number, one: string, many: string): string =>
  `${countWord(count)} ${count === 1 ? one : many}`;

/**
 * What heads the page: "Five settled, one to choose".
 *
 * @example
 * vendorsHeadline(works); // "Two settled and one price to agree"
 */
export function vendorsHeadline(works: readonly FamilyWork[]): string {
  const count = (standing: FamilyWork["standing"]): number =>
    works.filter((work) => work.standing === standing).length;
  const [settled, choose, price] = [count("settled"), count("choose"), count("price")];
  const parts = [
    settled > 0 ? `${countWord(settled)} settled` : null,
    choose > 0 ? `${countWord(choose)} to choose` : null,
    price > 0 ? plural(price, "price to agree", "prices to agree") : null,
  ].filter((part) => part !== null);
  if (parts.length === 2) return capitalised(parts.join(", "));
  if (parts.length > 0) return capitalised(listInWords(parts));
  return works.length > 0 ? "We’re looking again" : "Your vendors";
}

export const priceText = ({ amount }: Pick<ClientVendorProposal, "amount">): string =>
  formatAmount(clientAmount(amount.minor));

/** From the least to the most of the prices that wait, "₹5.9–7.1 L"; null while none does. */
function priceRange(offers: readonly Offer[]): string | null {
  const minors = offers.map((offer) => priceOn(offer)?.amount.minor).filter((m) => m !== undefined);
  if (minors.length === 0) return null;
  return formatShortAmount(clientAmount(Math.min(...minors)), clientAmount(Math.max(...minors)));
}

type Chip = Pick<StatusChipProps, "label" | "tone" | "icon">;

/** "By 20 November", or "Was due 20 November"; null while no day was asked for. */
export function chooseBy(work: Pick<FamilyWork, "open" | "chosen">, now: Date): string | null {
  const day = answerDay(work);
  return day ? dueLabel(day, now) : null;
}

/** "Choose by 20 November"; only "Choose" while no day was asked for, or once it is behind them. */
function chooseChip(work: FamilyWork, now: Date): Chip {
  const by = chooseBy(work, now);
  const label = by?.startsWith("By ") ? `Choose by ${by.slice(3)}` : "Choose";
  return { label, tone: "danger", icon: "stamp" };
}

/** Where one kind of work stands, for what waits on their home. */
export function workWords(
  work: FamilyWork,
  now: Date,
): { readonly line: string; readonly chip: Chip } {
  const { standing, chosen, open } = work;
  if (standing === "looking") {
    return {
      line: "You said no to those we sent",
      chip: { label: "We’re looking again", tone: "warning" },
    };
  }
  if (standing === "choose") {
    const range = priceRange(open);
    const many = `${capitalised(countWord(open.length))} to ${open.length === 1 ? "look at" : "choose from"}`;
    return { line: range ? `${many}, ${range}` : many, chip: chooseChip(work, now) };
  }
  const line = chosen?.option.vendor.name ?? "";
  if (standing === "price")
    return { line, chip: { label: "Agree the price", tone: "danger", icon: "stamp" } };
  return {
    line,
    chip: chosen ? standingChip(chosen.option) : { label: "Settled", tone: "success" },
  };
}

/** Where one vendor stands with them, in the words on its page. */
export function standingChip({ standing, answer }: ClientVendorOption): Chip {
  switch (standing) {
    case "open":
      return answer?.decision === "shortlisted"
        ? { label: "On your shortlist", tone: "info", icon: "heart" }
        : { label: "Yours to choose", tone: "warning" };
    case "chosen":
      return { label: "We’re booking them", tone: "warning" };
    case "booked":
      return { label: "Booked", tone: "success" };
    case "declined":
      return { label: "You said no", tone: "neutral", icon: "x" };
    case "withdrawn":
      return { label: "Not offered any more", tone: "neutral" };
  }
}

/** Who answered about a vendor and when, "Kabir chose them on 2 November"; the reader is "You". */
export function answerLine(
  { answer }: Pick<ClientVendorOption, "answer">,
  readerId: string,
  now: Date,
): string | null {
  if (!answer || answer.decision === "interested") return null;
  const did = {
    shortlisted: "put them on your shortlist",
    selected: "chose them",
    declined: "said no to them",
  }[answer.decision];
  const { decidedBy, decidedAt, recordedByAmpm } = answer;
  const who = decidedBy.id === readerId ? "You" : (decidedBy.name.trim().split(/\s+/)[0] ?? "");
  const byHand = recordedByAmpm ? " AMPM wrote it down." : "";
  return `${who} ${did} on ${formatNearDay(decidedAt, now)}.${byHand}`;
}

/** Where a vendor is and how far they go: "From Jaipur. They cover: Rajasthan." */
export function placeLine({ baseCity, serviceArea }: ClientVendorOption["vendor"]): string | null {
  // The team writes the area in its own words, so it stands after a colon rather than inside a sentence.
  const parts = [
    baseCity ? `From ${baseCity}.` : null,
    serviceArea ? `They cover: ${serviceArea}.` : null,
  ].filter((part) => part !== null);
  return parts.length > 0 ? parts.join(" ") : null;
}

/** What a vendor does, in the words that say the most in a line: what they would do here, or what AMPM says of them. */
export const vendorPitch = ({ vendor, scopeText }: ClientVendorOption): string =>
  vendor.description ?? scopeText;

/** What became of an earlier price, or of the last one while no price stands. */
export function priceStory(price: ClientVendorProposal, now: Date): string {
  const last = price.approval.answers.at(-1);
  const on = formatNearDay(last?.decidedAt ?? price.sharedAt, now);
  switch (price.standing) {
    case "accepted":
      return `Agreed on ${on}.`;
    case "declined":
      return `You said no to it on ${on}.`;
    case "changes_asked":
      return `You asked for changes on ${on}.`;
    case "replaced":
      return "A newer price took its place.";
    case "withdrawn":
      return "AMPM took it back.";
    case "waiting":
      return `Shared on ${formatNearDay(price.sharedAt, now)}.`;
  }
}

/** What stands where a price would, while none does; once the wedding is over none is on its way. */
export function noPriceLine({ option, versions }: Offer, isOver = false): string {
  if (isOver) return "No price was shared here.";
  if (versions[0]?.standing === "changes_asked") return "We’re working on a new price for you.";
  if (option.standing === "open") return "We’ll ask you about the price once we have it.";
  return "We’ll come back to you with the price.";
}

export interface ChooseQuestion {
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
}

/**
 * The question asked once more before a yes, and what the yes does: it chooses a vendor, agrees its price, or both.
 *
 * @example
 * chooseQuestion(offer, null).title; // "Choose Lumen and Lace?"
 */
export function chooseQuestion(offer: Offer, needed: string | null): ChooseQuestion {
  const { standing, vendor, function: at } = offer.option;
  const price = waitingPrice(offer);
  const last = "You can’t change your answer here afterwards.";
  const isChosen = standing !== "open";
  const confirmLabel = isChosen ? "Yes, agree it" : "Yes, choose them";
  const title =
    isChosen && price
      ? `Say yes to ${priceText(price)}?`
      : `Choose ${vendor.name}${at ? ` for ${at.name}` : ""}?`;
  if (!price)
    return { title, confirmLabel, description: `We’ll ask you about the price next. ${last}` };
  if (needed)
    return {
      title,
      confirmLabel,
      description: `It’s agreed at ${priceText(price)} once ${needed} says yes too. ${last}`,
    };
  const then = isChosen ? "and we book them" : `at ${priceText(price)}, and we book them`;
  return { title, confirmLabel, description: `That settles ${vendor.name} ${then}. ${last}` };
}
