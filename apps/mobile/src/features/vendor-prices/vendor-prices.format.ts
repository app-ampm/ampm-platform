import {
  formatNearDay,
  type VendorOptionItem,
  type VendorProposalItem,
  type VendorQuote,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

import { costText, percentText, priceText } from "@/features/wedding-budget/budget.format";

/*
 * What the team reads about what a vendor asks and what the family is offered for its work (TW-39, TW-62, D-332). No
 * fetching.
 */

interface Words {
  readonly label: string;
  readonly tone: StatusTone;
}

const CHIP: Readonly<Record<VendorProposalItem["status"], Words>> = {
  draft: { label: "Draft", tone: "neutral" },
  shared: { label: "With the family", tone: "warning" },
  revision_requested: { label: "Changes asked", tone: "warning" },
  accepted: { label: "Agreed", tone: "success" },
  declined: { label: "Turned down", tone: "neutral" },
  superseded: { label: "Replaced", tone: "neutral" },
  withdrawn: { label: "Taken back", tone: "neutral" },
};

/** Where a version stands, as its chip reads. */
export const versionChip = ({ status }: Pick<VendorProposalItem, "status">): Words => CHIP[status];

/** The one the family said yes to; it stands until they say yes to another. */
export const agreedVersion = (
  versions: readonly VendorProposalItem[],
): VendorProposalItem | undefined => versions.find(({ status }) => status === "accepted");

/**
 * The version whose price counts just now: the one they agreed to, the one they are deciding on, or the newest.
 *
 * @example
 * versionThatCounts(versions)?.amount; // what a list shows as "Client pays"
 */
export const versionThatCounts = (
  versions: readonly VendorProposalItem[],
): VendorProposalItem | undefined =>
  agreedVersion(versions) ?? versions.find(({ status }) => status === "shared") ?? versions[0];

/** What a draft waits for. */
const draftWords = ({ presentedAt, vendor }: VendorOptionItem): string =>
  presentedAt === null
    ? `Only the team sees this. Send ${vendor.name} to the family first, then share the price.`
    : "Only the team sees this. Share it once it’s right.";

function standing(version: VendorProposalItem, option: VendorOptionItem, now: Date): string {
  const { status, shared, answer } = version;
  const on = answer ? ` on ${formatNearDay(answer.at, now)}` : "";
  const who = answer?.by.name ?? "The family";
  switch (status) {
    case "draft":
      return draftWords(option);
    case "shared":
      return shared
        ? `The family has had it since ${formatNearDay(shared.at, now)}, and hasn’t answered yet.`
        : "The family hasn’t answered yet.";
    case "revision_requested":
      return `${who} asked for changes${on}.`;
    case "accepted":
      return `${who} said yes${on}. The price is locked.`;
    case "declined":
      return `${who} said no${on}.`;
    case "superseded":
      return answer
        ? `${who} answered${on}, and another price took its place.`
        : "Another price took its place before they answered.";
    case "withdrawn":
      return "Taken back. They aren’t asked about it any more.";
  }
}

/**
 * Where the newest version stands and what comes next; and, while they decide on another, the price they agreed to.
 *
 * @example
 * versionStanding(versions, option, now); // "Rhea Sharma asked for changes on 19 December."
 */
export function versionStanding(
  versions: readonly VendorProposalItem[],
  option: VendorOptionItem,
  now: Date,
): string {
  const [newest] = versions;
  if (!newest) return "";
  const said = standing(newest, option, now);
  const agreed = agreedVersion(versions);
  if (!agreed || agreed.id === newest.id) return said;
  return `${said} They said yes to ${priceText(agreed.amount)}, version ${agreed.versionNumber}, and that stands until they say yes to another.`;
}

/** An earlier version in a line: "Version 1, ₹3,95,000". */
export const versionName = ({ versionNumber, amount }: VendorProposalItem): string =>
  `Version ${versionNumber}, ${priceText(amount)}`;

/** Where an earlier version stands, on its own. */
export const earlierStanding = (
  version: VendorProposalItem,
  option: VendorOptionItem,
  now: Date,
): string => standing(version, option, now);

/** What it costs AMPM and what that leaves: "Our cost ₹4,70,000, 20.3% margin"; null for who may not know. */
export function costWords(version: VendorProposalItem): string | null {
  if (!("cost" in version)) return null;
  const { cost, marginPercent } = version;
  if (cost === null) return "No cost on it yet";
  const left = marginPercent === null ? "" : `, ${percentText(marginPercent)} margin`;
  return `Our cost ${costText(cost)}${left}`;
}

/** The same in rows, for the page of one vendor: what it costs, what that leaves, and the quote it is built on. */
export interface CostFacts {
  readonly cost: string;
  readonly margin: string | null;
  readonly quote: string | null;
}

/** Null for who may not know what a price costs AMPM: the server leaves it out of what they read. */
export function costFacts(version: VendorProposalItem | undefined): CostFacts | null {
  if (!version || !("cost" in version)) return null;
  const { cost, margin, marginPercent, quote } = version;
  return {
    cost: cost ? costText(cost) : "No cost on it yet",
    margin:
      margin && marginPercent !== null
        ? `${costText(margin)}, ${percentText(marginPercent)}`
        : null,
    quote: quote ? `Version ${quote.versionNumber}` : null,
  };
}

const QUOTE_CHIP: Readonly<Record<VendorQuote["standing"], Words>> = {
  current: { label: "Latest", tone: "success" },
  ended: { label: "No longer good", tone: "warning" },
  replaced: { label: "Earlier", tone: "neutral" },
};

/** Whether a quote can still be counted on, as its chip reads. */
export const quoteChip = ({ standing: at }: Pick<VendorQuote, "standing">): Words => QUOTE_CHIP[at];

/** When a quote came and how long it is good for: "Came 12 December, good until 26 January". */
export function quoteDays({ receivedOn, validUntil }: VendorQuote, now: Date): string {
  const came = `Came ${formatNearDay(receivedOn, now, { day: "written" })}`;
  return validUntil
    ? `${came}, good until ${formatNearDay(validUntil, now, { day: "written" })}`
    : came;
}

/** A quote in a choice of them: "₹4,70,000, version 2". */
export const quoteName = ({ amount, versionNumber }: VendorQuote): string =>
  `${costText(amount)}, version ${versionNumber}`;

/** What a vendor's prices come to on one row of a list. */
export interface PriceFigures {
  readonly version: VendorProposalItem | undefined;
  readonly quote: VendorQuote | undefined;
}

/** A row's prices as a screen reader says them; null while there is none. */
export function figuresSummary({ version, quote }: PriceFigures): string | null {
  const words = [
    version && `client pays ${priceText(version.amount)}, ${versionChip(version).label}`,
    quote && `their quote ${costText(quote.amount)}`,
    version && "cost" in version && version.marginPercent !== null
      ? `${percentText(version.marginPercent)} margin`
      : null,
  ].filter(Boolean);
  return words.length > 0 ? words.join(", ") : null;
}
