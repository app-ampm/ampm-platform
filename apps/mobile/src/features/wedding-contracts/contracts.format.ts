import {
  clientAmount,
  formatAmount,
  formatDay,
  formatDayRange,
  formatShortDay,
  internalAmount,
  type ContractParty,
  type ContractStatus,
  type SupplierContract,
  type WeddingContract,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/* What the team reads about a wedding's contracts (D-324): who each is with, where it stands, what is next. */

/** What a contract that is not there means, or one that is not this person's: the server never says which. */
export const CONTRACT_NOT_FOUND = {
  title: "This contract isn’t here",
  description: "The link may be old, or it isn’t one you work on.",
} as const;

export interface PartyWords {
  /** The side itself, where a new one is begun: "A hotel". */
  readonly side: string;
  /** The heading of its contracts. */
  readonly title: string;
  /** What stands under the heading before there is one. */
  readonly none: string;
  /** The title of the sheet that writes one. */
  readonly write: string;
}

export const PARTY_WORDS: Readonly<Record<ContractParty, PartyWords>> = {
  client: {
    side: "The client",
    title: "With the client",
    none: "None yet. What the client pays AMPM for the wedding is agreed here.",
    write: "A contract with the client",
  },
  hotel: {
    side: "A hotel",
    title: "With hotels",
    none: "None yet. Signing one settles the budget lines it pays for, and confirms the hotel’s booking step.",
    write: "A contract with a hotel",
  },
  vendor: {
    side: "A vendor",
    title: "With vendors",
    none: "None yet. Signing one settles the budget lines it pays for.",
    write: "A contract with a vendor",
  },
};

const CHIP: Readonly<Record<ContractStatus, { label: string; tone: StatusTone }>> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Sent, not signed", tone: "warning" },
  signed: { label: "Signed", tone: "success" },
  active: { label: "Under way", tone: "success" },
  completed: { label: "Finished", tone: "neutral" },
  terminated: { label: "Ended", tone: "neutral" },
};

/** Where a contract stands, in a word or two. */
export const contractChip = (status: ContractStatus): { label: string; tone: StatusTone } =>
  CHIP[status];

/**
 * Where it stands in a list, with the day it was signed; one that is out for a signature is for somebody to chase.
 *
 * @example
 * contractMark(contract, now).label; // "Signed 4 Oct"
 */
export function contractMark(
  { status, signedAt }: Pick<WeddingContract, "status" | "signedAt">,
  now: Date,
): { label: string; tone: StatusTone } {
  const { label, tone } = CHIP[status];
  if (status === "sent") return { label, tone: "danger" };
  if (status !== "signed" || !signedAt) return { label, tone };
  return { label: `${label} ${formatShortDay(signedAt, now, { day: "written" })}`, tone };
}

/** Whether it is with a hotel or a vendor, so that AMPM pays and none of it is a client's to read. */
export const isWithSupplier = (contract: WeddingContract): contract is SupplierContract =>
  contract.party !== "client";

/** Who the other side is: "Raj Niwas Palace". */
export const otherSide = (contract: WeddingContract): string =>
  isWithSupplier(contract) ? contract.supplier.name : contract.client.name;

/**
 * What it comes to, said from AMPM's side.
 *
 * @example
 * amountWords(contract); // "We pay ₹5,40,000", or "They pay ₹24,00,000" with the client
 */
export function amountWords(contract: WeddingContract): string {
  return isWithSupplier(contract)
    ? `We pay ${formatAmount(internalAmount(contract.cost.minor))}`
    : `They pay ${formatAmount(clientAmount(contract.amount.minor))}`;
}

type Days = Pick<WeddingContract, "startDate" | "endDate">;

/** "12 to 14 Feb 2027", "From 12 Feb 2027", "Until 14 Feb 2027"; null while no day is given. */
export function contractDays({ startDate, endDate }: Days): string | null {
  if (startDate && endDate) return formatDayRange(startDate, endDate);
  if (startDate) return `From ${formatDay(startDate)}`;
  return endDate ? `Until ${formatDay(endDate)}` : null;
}

/** The lines a contract pays for that the family has not said yes to, which keep it from being signed. */
const notAgreed = (contract: WeddingContract): readonly string[] =>
  isWithSupplier(contract)
    ? contract.lines
        .filter(({ status }) => status === "draft" || status === "proposed")
        .map(({ title }) => title)
    : [];

/**
 * What a contract still needs before it can be marked as signed; null once nothing does.
 *
 * @example
 * signingNeeds(contract); // "Attach the signed copy, and it can be marked as signed."
 */
export function signingNeeds(contract: WeddingContract): string | null {
  const [first, ...others] = notAgreed(contract);
  if (first !== undefined) {
    const lines = others.length === 0 ? `“${first}”` : `“${first}” and ${others.length} more`;
    return `The family hasn’t said yes to ${lines} yet. Ask them first, or take it off this contract.`;
  }
  return contract.file ? null : "Attach the signed copy, and it can be marked as signed.";
}

/**
 * Where it stands and what comes next, in a sentence or two.
 *
 * @example
 * contractStanding(contract); // "Signed on 10 Jan 2027, so its terms are settled."
 */
export function contractStanding(contract: WeddingContract): string {
  const { status, signedAt, endReason } = contract;
  const signedOn = signedAt ? `on ${formatDay(signedAt)}` : "by both sides";
  switch (status) {
    case "draft":
    case "sent": {
      const where =
        status === "draft" ? "Not signed yet." : `${otherSide(contract)} has it to sign.`;
      return `${where} ${signingNeeds(contract) ?? "Mark it as signed once both sides have."}`;
    }
    case "signed":
      return `Signed ${signedOn}, so its terms are settled.`;
    case "active":
      return `Under way. It was signed ${signedOn}.`;
    case "completed":
      return `Everything in it is done. It was signed ${signedOn}.`;
    case "terminated":
      return endReason ? `Ended: “${endReason}”` : "It was ended.";
  }
}

/** What a screen reader hears for one contract of the list. */
export function contractSummary(contract: WeddingContract): string {
  return [
    contract.title,
    otherSide(contract),
    contractDays(contract),
    amountWords(contract),
    contractChip(contract.status).label,
  ]
    .filter(Boolean)
    .join(", ");
}
