import { shiftOf, type FinalAccount, type FinalAccountPolicy, type KeptFigures } from "@ampm/core";

import { toClientMoney, toInternalMoney } from "../../common/money.js";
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

/** Whether another invoice or another cost came since it was prepared. */
export const hasMoved = (
  row: FinalAccountRow | null,
  { now }: Pick<AccountFigures, "now">,
): boolean => {
  const kept = keptOf(row);
  return kept !== null && shiftOf(kept, now) !== null;
};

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
