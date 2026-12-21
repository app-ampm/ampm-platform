import {
  hasDayPassed,
  rupeesFromMinor,
  type HotelProposalCreateRequest,
  type HotelProposalInternalView,
  type HotelProposalLineInput,
  type HotelProposalUpdateRequest,
  type HotelRateItemType,
} from "@ampm/core";

import { isIsoDate, moneyFromRupees, rupeesToMinor } from "./consultancy-admin.form";

/**
 * The proposal form's state as text, its parsing to the create and edit requests, and the draft a saved
 * version opens the edit form with (pure, so it is tested without rendering). Both totals are typed
 * (A-4); the margin is derived server-side, never here.
 */

/** The proposal's own fields as typed. */
export interface TotalsDraft {
  readonly clientTotal: string;
  readonly internalTotal: string;
  readonly validUntil: string;
}

export const EMPTY_TOTALS: TotalsDraft = { clientTotal: "", internalTotal: "", validUntil: "" };

/** One line of the proposal as the form holds it: all text until it is parsed on submit. */
export interface LineDraft {
  /** Stable for the life of the form, so a row keeps its own field state when an earlier one goes. */
  readonly key: number;
  readonly itemType: HotelRateItemType | null;
  readonly description: string;
  readonly quantity: string;
  readonly unitAmount: string;
  readonly totalAmount: string;
  // null until the staff member explicitly chooses: a line must not be submittable with an
  // unconsidered visibility (fail closed, security.md) — the client view carries client-visible lines.
  readonly clientVisible: boolean | null;
}

/** The editable part of a line: everything but its key. */
export type LinePatch = Partial<Omit<LineDraft, "key">>;

export function emptyLine(key: number): LineDraft {
  return {
    key,
    itemType: null,
    description: "",
    quantity: "",
    unitAmount: "",
    totalAmount: "",
    clientVisible: null,
  };
}

/** A positive quantity ("60", "1,200", "2.5"), or null. */
function parseQuantity(text: string): number | null {
  const quantity = Number(text.replace(/[,\s]/g, ""));
  return Number.isFinite(quantity) && quantity > 0 ? quantity : null;
}

/** Parse a line draft to the wire input, or null when any field is missing or out of range. */
export function lineToInput(draft: LineDraft): HotelProposalLineInput | null {
  const description = draft.description.trim();
  const quantity = parseQuantity(draft.quantity);
  const unitAmount = moneyFromRupees(draft.unitAmount);
  const totalAmount = moneyFromRupees(draft.totalAmount);
  if (draft.itemType === null || description.length === 0 || draft.clientVisible === null)
    return null;
  if (quantity === null || !unitAmount || !totalAmount) return null;
  return {
    itemType: draft.itemType,
    description,
    quantity,
    unitAmount,
    totalAmount,
    clientVisible: draft.clientVisible,
  };
}

type ProposalTerms = Omit<HotelProposalCreateRequest, "enquiryId">;

/** Whether the valid-until day as typed is a real one that has passed (D-264). */
export function hasValidUntilPassed(validUntil: string): boolean {
  const day = validUntil.trim();
  return isIsoDate(day) && hasDayPassed(day, new Date());
}

/** Both totals, an optional day still ahead and every line complete, or null while any is not. */
function parseTerms(totals: TotalsDraft, lines: readonly LineDraft[]): ProposalTerms | null {
  const clientTotal = moneyFromRupees(totals.clientTotal);
  const internalTotal = moneyFromRupees(totals.internalTotal);
  const validUntil = totals.validUntil.trim();
  if (clientTotal === null || internalTotal === null) return null;
  if (validUntil !== "" && !isIsoDate(validUntil)) return null;
  if (hasValidUntilPassed(validUntil)) return null;
  const parsed = lines.map(lineToInput);
  const complete = parsed.filter((line): line is HotelProposalLineInput => line !== null);
  if (complete.length !== parsed.length) return null;
  return {
    validUntil: validUntil === "" ? null : validUntil,
    clientTotal,
    internalTotal,
    lines: complete,
  };
}

/**
 * The create request when every field parses, else null (the submit stays disabled): both totals, an
 * optional day still ahead, and each line complete with its visibility chosen.
 */
export function proposalRequest(
  enquiryId: string,
  totals: TotalsDraft,
  lines: readonly LineDraft[],
): HotelProposalCreateRequest | null {
  const terms = parseTerms(totals, lines);
  return terms === null ? null : { enquiryId, ...terms };
}

/**
 * The edit request for a draft when every field parses, else null. It sends the whole draft (both
 * totals, the date — null clears it — and the full line set, which replaces the saved one). A reader
 * without the internal-amount grant never saw the internal total, so `withInternalTotal` false leaves
 * it out of both the form and the request: the saved figure stays as it is.
 */
export function proposalUpdateRequest(
  totals: TotalsDraft,
  lines: readonly LineDraft[],
  withInternalTotal: boolean,
): HotelProposalUpdateRequest | null {
  // Without the grant the internal total is not the form's to check, so a placeholder stands in for
  // the parse and is then dropped from the request.
  const internal = withInternalTotal ? totals.internalTotal : "0";
  const terms = parseTerms({ ...totals, internalTotal: internal }, lines);
  if (terms === null) return null;
  if (withInternalTotal) return terms;
  const { internalTotal: _dropped, ...rest } = terms;
  return rest;
}

/** A saved draft as the form's text: the totals and every line, each line keyed by its position. */
export function draftFromProposal(proposal: HotelProposalInternalView): {
  readonly totals: TotalsDraft;
  readonly lines: readonly LineDraft[];
} {
  return {
    totals: {
      clientTotal: rupeesFromMinor(proposal.clientTotal.minor),
      internalTotal: proposal.internalTotal ? rupeesFromMinor(proposal.internalTotal.minor) : "",
      validUntil: proposal.validUntil ?? "",
    },
    lines: proposal.lines.map((line, key) => ({
      key,
      itemType: line.itemType,
      description: line.description,
      quantity: String(line.quantity),
      unitAmount: rupeesFromMinor(line.unitAmount.minor),
      totalAmount: rupeesFromMinor(line.totalAmount.minor),
      clientVisible: line.clientVisible,
    })),
  };
}

/** The quantity's error line: required, and a number above zero. */
export function quantityError(text: string): string | undefined {
  if (text.trim() === "") return "Enter the quantity";
  return parseQuantity(text) === null ? "Enter a quantity above zero" : undefined;
}

/**
 * What the lines the client will see add up to, in paise: null until there is at least one such line
 * and every one of them has a total that parses, so a half-typed line never shows a misleading sum.
 */
export function clientLinesTotalMinor(lines: readonly LineDraft[]): number | null {
  const totals = lines
    .filter((line) => line.clientVisible === true)
    .map((line) => rupeesToMinor(line.totalAmount.trim()));
  if (totals.length === 0) return null;
  let sum = 0;
  for (const total of totals) {
    if (total === null) return null;
    sum += total;
  }
  return Number.isSafeInteger(sum) ? sum : null;
}
