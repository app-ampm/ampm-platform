import {
  capitalised,
  countWord,
  formatDay,
  formatDayRange,
  formatNearDay,
  formatShortDay,
  indiaDay,
  isVendorGoingAhead,
  listInWords,
  vendorsToRemindOf,
  vendorsUndecided,
  type VendorAssignmentStatus,
  type VendorDayWarning,
  type VendorDecision,
  type VendorOptionDays,
  type VendorOptionItem,
  type VendorWeddingItem,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import { costText, WHOLE_WEDDING } from "@/features/wedding-budget/budget.format";

/*
 * What the team reads about a wedding's vendors (TW-38, D-330): what each is for, where it stands with the family,
 * and what to know before counting on it. No fetching.
 */

/** What an option that is not there means, or one that is not this person's: the server never says which. */
export const OPTION_NOT_FOUND = {
  title: "This vendor isn’t here",
  description: "The link may be old, or the wedding isn’t one you work on.",
} as const;

/**
 * What the family gets of a vendor, said wherever the team works with one; that a quote is kept from it, only to those
 * who may know there is one.
 */
export const familySees = (readsQuotes: boolean): string =>
  `a vendor’s name, its pictures, what it would do, and the price you share.${readsQuotes ? " Never its quote." : ""} Its phone number only once they chose it and you show it to them.`;

interface Words {
  readonly label: string;
  readonly tone: StatusTone;
}

const CHIP: Readonly<Record<Exclude<VendorAssignmentStatus, "option">, Words>> = {
  shortlisted: { label: "On their shortlist", tone: "info" },
  selected: { label: "Chosen", tone: "success" },
  contracted: { label: "Contract signed", tone: "success" },
  delivering: { label: "At work", tone: "success" },
  completed: { label: "Finished", tone: "neutral" },
  declined: { label: "Turned down", tone: "neutral" },
  cancelled: { label: "Taken off", tone: "neutral" },
};

/** Where a vendor stands once it is more than one of the options, as its chip reads. */
export const chosenChip = (status: Exclude<VendorAssignmentStatus, "option">): Words =>
  CHIP[status];

/** Where a vendor stands with the family, as its chip reads. */
export function optionChip({ status, presentedAt, answer }: VendorOptionItem): Words {
  if (status !== "option") return CHIP[status];
  if (presentedAt === null) return { label: "Not sent yet", tone: "neutral" };
  return answer
    ? { label: "Interested", tone: "info" }
    : { label: "Waiting for them", tone: "warning" };
}

/** The same on the vendor's own page, which says of a wedding only whether its family has been shown it. */
function vendorWeddingChip({ status, isPresented }: VendorWeddingItem): Words {
  if (status !== "option") return CHIP[status];
  return isPresented
    ? { label: "With the family", tone: "warning" }
    : { label: "Not sent yet", tone: "neutral" };
}

const PAPER: Readonly<Record<"none" | "unsigned", Words>> = {
  none: { label: "No contract yet", tone: "warning" },
  unsigned: { label: "Contract not signed", tone: "danger" },
};

/** Where a vendor stands with one wedding, and that a contract is still to be signed where the family chose it. */
export function vendorWeddingChips(it: VendorWeddingItem): readonly Words[] {
  const paper = "contract" in it && it.contract !== "signed" ? PAPER[it.contract] : null;
  const isMissing = paper !== null && isVendorGoingAhead(it.status);
  return [vendorWeddingChip(it), ...(isMissing ? [paper] : [])];
}

/**
 * What AMPM pays a vendor for a wedding, and how much of it is paid; null while nothing is agreed or paid, and for who
 * may not know.
 *
 * @example
 * vendorWeddingMoney(it); // "We pay ₹6,40,000, ₹3,20,000 paid"
 */
export function vendorWeddingMoney(it: VendorWeddingItem): string | null {
  const cost = "cost" in it && it.cost ? `We pay ${costText(it.cost)}` : null;
  const paid = "paid" in it && it.paid.minor > 0 ? `${costText(it.paid)} paid` : null;
  return [cost, paid].filter(Boolean).join(", ") || null;
}

/** Turned down or taken off, so nobody works with it here any more. */
export const isGone = ({ status }: Pick<VendorOptionItem, "status">): boolean =>
  status === "declined" || status === "cancelled";

/** The family has it and can still say yes. */
const isWithFamily = ({ status, presentedAt }: VendorOptionItem): boolean =>
  presentedAt !== null && (status === "option" || status === "shortlisted");

const isNotSent = ({ status, presentedAt }: VendorOptionItem): boolean =>
  status === "option" && presentedAt === null;

/** What it is for: "Sangeet, 13 Feb", or "The whole wedding". */
export function whatFor(option: Pick<VendorOptionItem, "function">, now: Date): string {
  const { function: fn } = option;
  return fn ? `${fn.name}, ${formatShortDay(fn.functionDate, now)}` : WHOLE_WEDDING;
}

const DAYS: Readonly<Record<VendorDayWarning, Words & { readonly text: string }>> = {
  booked: {
    label: "Booked those days",
    tone: "danger",
    text: "They said they’re booked on those days.",
  },
  away: {
    label: "Away those days",
    tone: "danger",
    text: "They said they’re away on those days.",
  },
  held: {
    label: "Held for somebody",
    tone: "danger",
    text: "They’re holding those days for somebody else.",
  },
  another_wedding: {
    label: "On another wedding",
    tone: "danger",
    text: "Another of AMPM’s weddings has them on those days.",
  },
  not_asked: {
    label: "Not asked about the days",
    tone: "warning",
    text: "Nobody has asked them about those days yet.",
  },
  ask_again: {
    label: "Ask about the days again",
    tone: "warning",
    text: "It’s a while since they were asked. Ask again.",
  },
};

const warningsOf = (option: VendorOptionItem): readonly VendorDayWarning[] =>
  "days" in option ? option.days.warnings : [];

/** What to know first about their days; null when nothing is, or for who may not read it. */
export function daysMark(option: VendorOptionItem): Words | null {
  const [first] = warningsOf(option);
  if (!first) return null;
  const { label, tone } = DAYS[first];
  return { label, tone };
}

/** What to know about their days in full: "They said they’re booked on those days." */
export const daysWarning = ({ warnings }: VendorOptionDays): string | null =>
  warnings.length === 0 ? null : warnings.map((warning) => DAYS[warning].text).join(" ");

/** The days it is about: "12 to 14 Feb 2027". */
export const daysAsked = ({ from, to }: Pick<VendorOptionDays, "from" | "to">): string =>
  from === to ? formatDay(from) : formatDayRange(from, to);

/** Where it stands and what comes next, in a sentence or two. */
export function optionStanding(option: VendorOptionItem, now: Date): string {
  const { status, presentedAt, scopeText, answer, cancelReason } = option;
  const on = answer ? ` on ${formatNearDay(answer.decidedAt, now)}` : "";
  switch (status) {
    case "option":
      if (presentedAt === null) {
        return scopeText === null
          ? "Only the team sees this. Write what they would do, then send it to the family."
          : "Only the team sees this. Send it once the family should choose.";
      }
      return answer
        ? `The family said${on} that they’re interested. They haven’t decided yet.`
        : `The family has had this since ${formatNearDay(presentedAt, now)}, and hasn’t answered yet.`;
    case "shortlisted":
      return `The family put them on their shortlist${on}. They haven’t decided yet.`;
    case "selected":
      return `The family chose them${on}. Once the price is agreed, the contract comes next.`;
    case "contracted":
      return "The contract is signed. What they bring comes next.";
    case "delivering":
      return "They’re at work on the wedding.";
    case "completed":
      return "Everything they were asked for is done.";
    case "declined":
      return `The family turned them down${on}.`;
    case "cancelled":
      return cancelReason ? `Taken off the wedding: “${cancelReason}”` : "Taken off the wedding.";
  }
}

const SAID: Readonly<Record<VendorDecision, string>> = {
  interested: "Said they’re interested",
  shortlisted: "Put them on the shortlist",
  selected: "Chose them",
  declined: "Turned them down",
};

/** What one of the family said and when, and who at AMPM wrote it down for them. */
export function optionAnswerLine(
  answer: NonNullable<VendorOptionItem["answer"]>,
  now: Date,
): string {
  const said = `${SAID[answer.decision]}, ${formatNearDay(answer.decidedAt, now)}`;
  return answer.recordedBy ? `${said}. Written down by ${answer.recordedBy.name}` : said;
}

/** A row, as a screen reader says it. */
export const optionSummary = (option: VendorOptionItem, now: Date): string =>
  [
    option.vendor.name,
    whatFor(option, now),
    optionChip(option).label,
    option.isAwaitingReply ? "they wrote" : null,
    option.isPick && !isGone(option) ? "our pick" : null,
    daysMark(option)?.label ?? null,
  ]
    .filter((part) => part !== null)
    .join(", ");

/** "1 vendor", "3 vendors". */
export const vendorsCount = (count: number): string =>
  count === 1 ? "1 vendor" : `${count} vendors`;

/** Under the heading: "One chosen, two with the family and one not sent yet." */
export function vendorsStanding(options: readonly VendorOptionItem[]): string {
  const standing = options.filter((option) => !isGone(option));
  if (standing.length === 0) return "Nobody is offered at the moment.";
  const withFamily = standing.filter(isWithFamily).length;
  const notSent = standing.filter(isNotSent).length;
  const chosen = standing.length - withFamily - notSent;
  const parts = [
    { count: chosen, words: "chosen" },
    { count: withFamily, words: "with the family" },
    { count: notSent, words: "not sent yet" },
  ].filter(({ count }) => count > 0);
  return `${capitalised(listInWords(parts.map(({ count, words }) => `${countWord(count)} ${words}`)))}.`;
}

/** What reminding the family of its vendors comes to just now, or why not today. */
export interface VendorRemindState {
  readonly label: string;
  readonly canSend: boolean;
}

/**
 * The button that reminds the family of the vendors they have still to choose; null while there are none.
 *
 * @example
 * vendorRemindState(options, now)?.label; // "Remind them"
 */
export function vendorRemindState(
  options: readonly VendorOptionItem[],
  now: Date,
): VendorRemindState | null {
  const undecided = vendorsUndecided(options);
  if (undecided.length === 0) return null;
  if (vendorsToRemindOf(options, now).length > 0) return { label: "Remind them", canSend: true };
  const today = indiaDay(now);
  const wasReminded = undecided.some(
    ({ remindedAt }) => remindedAt !== null && indiaDay(new Date(remindedAt)) === today,
  );
  return { label: wasReminded ? "Reminded today" : "Remind from tomorrow", canSend: false };
}

export interface VendorGroup {
  readonly category: VendorOptionItem["category"];
  readonly options: readonly VendorOptionItem[];
}

/** The wedding's vendors under what they do, in the server's order, those that are gone left out. */
export function vendorGroups(options: readonly VendorOptionItem[]): readonly VendorGroup[] {
  const groups = new Map<
    string,
    { category: VendorGroup["category"]; options: VendorOptionItem[] }
  >();
  for (const option of options) {
    if (isGone(option)) continue;
    const { category } = option;
    const group = groups.get(category.id) ?? { category, options: [] };
    group.options.push(option);
    groups.set(category.id, group);
  }
  return [...groups.values()];
}
