import { shiftOf, type FinalAccount, type FinalAccountPolicy, type KeptFigures } from "@ampm/core";

import { toClientMoney, toInternalMoney } from "../../common/money.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { AccountFigures } from "./account-figures.service.js";
import type { FinalAccountRow } from "./final-account.repository.js";

type Person = { readonly id: string; readonly name: string };

/** What the account said as it was prepared; null while it is a draft. */
export function keptOf(row: FinalAccountRow | null): KeptFigures | null {
  if (!row?.totalClientBilled || !row.totalClientPaid) return null;
  if (!row.totalHotelCost || !row.totalVendorCost || !row.totalOtherCost) return null;
  return {
    billed: toClientMoney(row.totalClientBilled),
    paid: toClientMoney(row.totalClientPaid),
    hotelCost: toInternalMoney(row.totalHotelCost),
    vendorCost: toInternalMoney(row.totalVendorCost),
    otherCost: toInternalMoney(row.totalOtherCost),
  };
}

/** Whether the family was asked for what the approved account says: then their statement is the one AMPM said yes to. */
export const isAsApproved = (row: FinalAccountRow | null, billed: Prisma.Decimal): boolean =>
  row?.status === "approved" && row.totalClientBilled?.equals(billed) === true;

/** Whether another invoice or another cost came since it was prepared. */
export const hasMoved = (
  row: FinalAccountRow | null,
  { now }: Pick<AccountFigures, "now">,
): boolean => {
  const kept = keptOf(row);
  return kept !== null && shiftOf(kept, now) !== null;
};

/** The account as closing a wedding asks for it. */
export interface AccountForClosing extends Pick<AccountFigures, "missing" | "unpaid"> {
  /** What still has to happen to it; null once it is approved and says the same. */
  readonly waitsFor: string | null;
}

export function waitsFor(
  row: FinalAccountRow | null,
  figures: Pick<AccountFigures, "now" | "missing">,
): string | null {
  if (!row || row.status === "draft") return "Nobody has prepared the final account yet";
  // It is a cost of nothing, so the figures alone would not tell.
  const [bill] = figures.missing.bills;
  if (bill) return `${bill.supplier}’s bill ${bill.number} is on no line of the budget yet`;
  if (hasMoved(row, figures)) return "An invoice or a cost has changed since it was prepared";
  return row.status === "approved" ? null : "The final account waits for somebody to approve it";
}

const said = (by: Person | null, at: Date | null) =>
  by && at ? { by: { id: by.id, name: by.name }, at: at.toISOString() } : null;

function returnedOf(row: FinalAccountRow | null): FinalAccount["returned"] {
  const back = row && said(row.returner, row.returnedAt);
  return back && row.returnReason !== null ? { ...back, reason: row.returnReason } : null;
}

/** The account as its three readers see it (TW-84), RESTRICTED-FINANCE as a whole. */
export const toFinalAccount = (
  row: FinalAccountRow | null,
  figures: AccountFigures,
  { secondPerson }: FinalAccountPolicy,
): FinalAccount => ({
  status: row?.status ?? "draft",
  now: figures.now,
  kept: keptOf(row),
  hasMoved: hasMoved(row, figures),
  missing: figures.missing,
  unpaid: [...figures.unpaid],
  prepared: row && said(row.preparer, row.preparedAt),
  approved: row && said(row.approver, row.approvedAt),
  returned: returnedOf(row),
  needsSecondPerson: secondPerson,
  version: row?.version ?? 0,
});
