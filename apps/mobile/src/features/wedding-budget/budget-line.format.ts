import {
  formatShortDay,
  listInWords,
  type BudgetCorrection,
  type BudgetLineHistory,
  type BudgetLineInternalView,
  type Money,
  type StaffApproval,
} from "@ampm/core";

import type { AnswerChip } from "@/features/approvals/decided.format";
import { answerChip } from "@/features/wedding-approvals/tracker.format";

import { priceText } from "./budget.format";

/* What the page of one line says about where it stands and how it came there (TW-37, D-323). No fetching. */

type Line = BudgetLineInternalView;

/** What they said yes to: a vendor's price, the hotel's proposal, or the line itself. */
function agreedWords({ proposal, vendorProposal, asked }: Line, amount: Money): string {
  if (vendorProposal) {
    const { vendorName, versionNumber } = vendorProposal;
    return `The family said yes to ${vendorName} at ${priceText(amount)}, version ${versionNumber}.`;
  }
  return proposal !== null && asked === null
    ? `The family accepted ${priceText(amount)} with the hotel’s proposal, version ${proposal.versionNumber}.`
    : `The family said yes to ${priceText(amount)}.`;
}

/** What stands behind an approved amount: the proposal they accepted, their yes to the line, or a correction. */
function approvedWords(line: Line): string {
  const { approved, agreed, estimate } = line;
  if (!approved) return "";
  const said = agreedWords(line, agreed ?? approved);
  const isCorrected = agreed !== null && agreed.minor !== approved.minor;
  const corrected = isCorrected ? ` Finance corrected it to ${priceText(approved)}.` : "";
  const isReplanned = estimate !== null && estimate.minor !== approved.minor;
  const how = line.vendorProposal?.isStanding
    ? "share a new price of theirs"
    : "ask them about that";
  const next = isReplanned
    ? `It’s planned at ${priceText(estimate)} now, so ${how} before it counts.`
    : "That amount is locked.";
  return `${said}${corrected} ${next}`;
}

/** The vendors they are choosing between for it, each at its price; what they agreed to stands until then (D-332). */
function choosingWords({ vendorsAsked, approved }: Line): string {
  const [first, ...others] = vendorsAsked.map(
    ({ vendorName, amount }) => `${vendorName} at ${priceText(amount)}`,
  );
  const before = approved ? ` ${priceText(approved)} stands until they say yes.` : "";
  if (others.length === 0) return `They’re deciding on ${first}.${before}`;
  return `They’re choosing between ${listInWords([first ?? "", ...others])}.${before}`;
}

/**
 * Where a line stands and what comes next, in a sentence or two.
 *
 * @example
 * standingWords(line, now); // "The family hasn’t been asked about it."
 */
export function standingWords(line: Line, now: Date): string {
  const { status, estimate, asked, approved } = line;
  if (status === "proposed" && asked) {
    const before = approved ? ` ${priceText(approved)} stands until they say yes.` : "";
    return `They were asked about ${priceText(asked.amount)} on ${formatShortDay(asked.askedAt, now)}, and are deciding.${before}`;
  }
  if (line.vendorsAsked.length > 0) return choosingWords(line);
  if (approved) return approvedWords(line);
  if (!estimate) return "Give it an amount, and the family can be asked about it.";
  // They said no, asked for changes, or were never held to answer: the history says which.
  if (asked)
    return `They haven’t agreed to ${priceText(asked.amount)}. Change it, or ask them again.`;
  return "The family hasn’t been asked about it.";
}

/**
 * What there is to do about a change AMPM said yes to, until the family approves the amount that comes of it. A
 * signed contract settles its lines' amounts, so there it comes off the contract first.
 */
export function promisedWords({ status }: Pick<Line, "status">): string {
  if (status === "committed")
    return "A signed contract settles this amount. Take the line off the contract to change it, then ask the family.";
  if (status === "proposed") return "They’re deciding on the new amount now.";
  return "Plan it into the amount here, then ask the family.";
}

/** One thing that has happened with a line. */
export type HistoryEntry =
  | { readonly kind: "ask"; readonly at: string; readonly approval: StaffApproval }
  | { readonly kind: "correction"; readonly at: string; readonly correction: BudgetCorrection };

/** Each time the family was asked and each correction, the newest first. */
export function historyEntries({ asks, corrections }: BudgetLineHistory): readonly HistoryEntry[] {
  return [
    ...asks.map((approval) => ({ kind: "ask", at: approval.requestedAt, approval }) as const),
    ...corrections.map(
      (correction) => ({ kind: "correction", at: correction.at, correction }) as const,
    ),
  ].sort((a, b) => b.at.localeCompare(a.at));
}

/**
 * What became of a question on a chip. A line is asked about again only once the last question was settled or
 * taken back, so one that ended with nobody's answer was taken back.
 */
export function askChip(approval: StaffApproval, now: Date): AnswerChip {
  const wasTakenBack = approval.status === "superseded" && approval.decidedAt === null;
  return wasTakenBack
    ? { label: "Taken back", tone: "neutral", icon: "undo" }
    : answerChip(approval, now);
}

/** "Version 2, asked 3 Nov by Ishaan Verma"; a vendor's price begins with whose it was. */
export function askWords(approval: StaffApproval, now: Date): string {
  const { recordType, title, versionNumber, requestedAt, requestedBy } = approval;
  const asked = `asked ${formatShortDay(requestedAt, now)} by ${requestedBy.name}`;
  return recordType === "vendor_proposal"
    ? `${title}, version ${versionNumber}, ${asked}`
    : `Version ${versionNumber}, ${asked}`;
}

/** "By Farah Ali, 9 Nov". */
export function correctionWords({ by, at }: BudgetCorrection, now: Date): string {
  return `By ${by ?? "someone at AMPM"}, ${formatShortDay(at, now)}`;
}

/** What each question over a line asks before it is done, and says once it is. */
export type LineVerb = "take_back" | "hide" | "remove";

interface VerbWords {
  readonly title: string;
  readonly description: string;
  readonly confirm: string;
  readonly done: string;
}

/**
 * The words of the sheet that asks before a line is taken back, kept to the team, or taken off.
 *
 * @example
 * verbWords("remove", line).title; // "Take Flowers off the budget?"
 */
export function verbWords(verb: LineVerb, { title, approved }: Line): VerbWords {
  switch (verb) {
    case "take_back":
      return {
        title: "Take the question back?",
        description: approved
          ? `They won’t be asked about ${title} any more, and the ${priceText(approved)} they approved stands.`
          : `They won’t be asked about ${title} any more. They still see the line, and you can change it and ask again.`,
        confirm: "Take it back",
        done: "The family isn’t asked about it any more",
      };
    case "hide":
      return {
        title: "Keep it to the team?",
        description: `The family won’t see ${title} in their budget until you show it again.`,
        confirm: "Keep it to the team",
        done: "Only the team sees it now",
      };
    case "remove":
      return {
        title: `Take ${title} off the budget?`,
        description: "For a line added by mistake. The family hasn’t approved it.",
        confirm: "Take it off",
        done: `${title} is off the budget`,
      };
  }
}
