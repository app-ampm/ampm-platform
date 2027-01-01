import {
  capitalised,
  countWord,
  formatNearDay,
  isVendorGoingAhead,
  listInWords,
  type VendorOptionItem,
  type VendorProposalItem,
} from "@ampm/core";
import type { StepperStep } from "@ampm/ui";

import { WHOLE_WEDDING } from "@/features/wedding-budget/budget.format";

import { chosenChip, isGone, type VendorGroup } from "./vendor-options.format";

/* What the team reads about one kind of work on a wedding (AVendors): how far it is, and how far the chosen one is. */

/** The family said yes to it, whatever came of it since. */
const isChosen = ({ status }: VendorOptionItem): boolean =>
  isVendorGoingAhead(status) || status === "completed";

/** The one the family chose for this kind of work; the first where it chose one for each of a few functions. */
export const chosenOf = (options: readonly VendorOptionItem[]): VendorOptionItem | undefined =>
  options.find(isChosen);

const numbered = (count: number, one: string, many: string): string =>
  count === 1 ? one : `${capitalised(countWord(count))} ${many}`;

/**
 * Where a kind of work stands, under its name: the furthest any of its vendors has come.
 *
 * @example
 * kindStanding(group); // "Three with the family"
 */
export function kindStanding({ options }: Pick<VendorGroup, "options">): string {
  const chosen = options.filter(isChosen);
  const [first] = chosen;
  if (first && first.status !== "option") {
    return numbered(chosen.length, chosenChip(first.status).label, "chosen");
  }
  const shortlisted = options.filter(({ status }) => status === "shortlisted").length;
  if (shortlisted > 0) return numbered(shortlisted, "On their shortlist", "on their shortlist");
  const sent = options.filter(({ presentedAt }) => presentedAt !== null).length;
  return sent > 0 ? numbered(sent, "With the family", "with the family") : "Not sent yet";
}

/**
 * A kind of work and how many are offered for it: "Photography, three options sent".
 *
 * @example
 * kindTitle(group); // "Artists, one option not sent yet"
 */
export function kindTitle({ category, options }: VendorGroup): string {
  const all = options.length;
  const sent = options.filter(({ presentedAt }) => presentedAt !== null).length;
  const word = all === 1 ? "option" : "options";
  if (sent === 0) return `${category.name}, ${countWord(all)} ${word} not sent yet`;
  if (sent === all) return `${category.name}, ${countWord(all)} ${word} sent`;
  return `${category.name}, ${countWord(sent)} of ${countWord(all)} options sent`;
}

const step = (key: string, label: string, state: StepperStep["state"]): StepperStep => ({
  key,
  label,
  state,
});

/** How far its price is, for who may read it. */
function priceStep(version: VendorProposalItem | undefined): StepperStep {
  if (!version) return step("price", "A price for the family", "upcoming");
  switch (version.status) {
    case "accepted":
      return step("price", "Price agreed", "done");
    case "shared":
      return step("price", "Price with the family", "current");
    case "revision_requested":
      return step("price", "They asked to change the price", "current");
    default:
      return step("price", "Price not with the family", "current");
  }
}

export interface ChosenProgress {
  readonly chosen: VendorOptionItem;
  /** All of its kind, itself among them. */
  readonly options: readonly VendorOptionItem[];
  /** The price that counts; left out for someone who reads none. */
  readonly price?: { readonly version: VendorProposalItem | undefined } | undefined;
}

/** What has happened with the vendor the family chose, and what is still to come. */
export function chosenSteps(
  { chosen, options, price }: ChosenProgress,
  now: Date,
): readonly StepperStep[] {
  const { answer, status } = chosen;
  const isOneSent = options.filter(({ presentedAt }) => presentedAt !== null).length <= 1;
  const on = answer?.decision === "selected" ? ` on ${formatNearDay(answer.decidedAt, now)}` : "";
  const isSigned = status !== "selected";
  return [
    step("sent", isOneSent ? "Shown to the family" : "Options sent", "done"),
    step("chosen", `Chosen${on}`, "done"),
    ...(price ? [priceStep(price.version)] : []),
    step("contract", "Contract signed", isSigned ? "done" : "upcoming"),
    ...(status === "completed" ? [step("finished", "Finished", "done")] : []),
  ];
}

/**
 * Under a vendor's name on its page: what it does, what for, and where it is from.
 *
 * @example
 * optionLine(option, now); // "Photography. Sangeet, 13 February. Udaipur"
 */
export function optionLine(
  { category, function: fn, vendor }: VendorOptionItem,
  now: Date,
): string {
  const what = fn
    ? `${fn.name}, ${formatNearDay(fn.functionDate, now, { day: "written" })}`
    : WHOLE_WEDDING;
  return [category.name, what, vendor.baseCity].filter(Boolean).join(". ");
}

export interface OfferedWords {
  readonly title: string;
  readonly text: string;
}

const namesOf = (options: readonly VendorOptionItem[]): string =>
  listInWords(options.map(({ vendor }) => vendor.name));

/** Whom the family chose, and over whom; or that it hasn't. */
function offeredText(offered: readonly VendorOptionItem[], now: Date): string {
  const chosen = offered.filter(isChosen);
  const others = offered.filter((option) => !isChosen(option));
  const [first] = chosen;
  if (!first) {
    const isSent = offered.some(({ presentedAt }) => presentedAt !== null);
    return `${namesOf(offered)}. ${isSent ? "They haven’t chosen yet." : "The family has none of them yet."}`;
  }
  const at = chosen.length === 1 ? first.answer?.decidedAt : undefined;
  const on = at ? ` on ${formatNearDay(at, now)}` : "";
  return `They chose ${namesOf(chosen)}${on}${others.length > 0 ? `, over ${namesOf(others)}` : ""}.`;
}

/**
 * How many are offered for the work one vendor is offered for, and what came of it (AOfferEdit); null while it is the
 * only one.
 *
 * @example
 * offeredWords(option, options, now)?.title; // "Six were offered"
 */
export function offeredWords(
  { category }: Pick<VendorOptionItem, "category">,
  options: readonly VendorOptionItem[],
  now: Date,
): OfferedWords | null {
  const offered = options.filter((each) => each.category.id === category.id && !isGone(each));
  if (offered.length < 2) return null;
  const count = capitalised(countWord(offered.length));
  return { title: `${count} are offered`, text: offeredText(offered, now) };
}
