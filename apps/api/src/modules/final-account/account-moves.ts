import {
  errors,
  type FinalAccountMoveRequest,
  type FinalAccountStatus,
  type WeddingProjectStatus,
} from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import { moneyToDecimalString } from "../../common/money.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import type { AccountFigures } from "./account-figures.service.js";
import { FINAL_ACCOUNT } from "./final-account-keys.js";
import type { FinalAccountRow, FinalAccountStand } from "./final-account.repository.js";

/** The account of a wedding that is held, at one moment. */
export interface HeldAccount {
  readonly projectId: string;
  readonly wedding: WeddingProjectStatus;
  readonly row: FinalAccountRow | null;
  readonly figures: AccountFigures;
  /** It says something else now than when it was prepared. */
  readonly isMoved: boolean;
}

/** Where an account stands after a move; what is left out stays as it was. */
type Stand = Partial<FinalAccountStand> & Pick<FinalAccountStand, "status">;

export const NOT_THERE = "Nobody has prepared this account yet";
const STANDS: Readonly<Record<FinalAccountStatus, string>> = {
  draft: NOT_THERE,
  reconciled: "This account waits for a yes already",
  approved: "This account is approved already",
};
const NOT_PREPARED = {
  ...{ totalClientBilled: null, totalClientPaid: null },
  ...{ totalHotelCost: null, totalVendorCost: null, totalOtherCost: null },
  ...{ preparedBy: null, preparedAt: null },
} as const;
const NOT_APPROVED = { approvedBy: null, approvedAt: null } as const;
const NOT_RETURNED = { returnedBy: null, returnedAt: null, returnReason: null } as const;

/** Refuses a move §7 has not (409), or not for them (403). One that says something else now is prepared again. */
export function assertMove(
  principal: Principal,
  { projectId, row, isMoved }: HeldAccount,
  to: FinalAccountStatus,
): void {
  const from = row?.status ?? "draft";
  const isAgain = to === "reconciled" && from !== "draft";
  if (isAgain && !isMoved) throw errors.conflict(STANDS[from]);
  const start = isAgain && from === "reconciled" ? "draft" : from;
  if (canTransition(toPolicyPrincipal(principal), FINAL_ACCOUNT, start, to, { projectId })) return;
  throw hasTransition(FINAL_ACCOUNT, start, to)
    ? errors.forbidden()
    : errors.conflict(STANDS[from]);
}

/** Refuses to prepare the account of a wedding that is not over. */
export function assertOver({ wedding }: Pick<HeldAccount, "wedding">): void {
  if (wedding === "closure") return;
  throw errors.conflict("Start closing the wedding first. The account is made once it is over.");
}

/** Refuses while something is missing without which a figure would be wrong. */
export function assertComplete({ figures: { missing } }: Pick<HeldAccount, "figures">): void {
  const [milestone] = missing.milestones;
  if (milestone) {
    throw errors.conflict(
      `The family has no invoice for “${milestone.name}”. Send it, or let it go.`,
    );
  }
  const [bill] = missing.bills;
  if (!bill) return;
  const { number, supplier } = bill;
  throw errors.conflict(`Put bill ${number} from ${supplier} on a line of the budget first`);
}

/** Where the account stands after a move, with all that goes with it. */
export function standAs(
  { figures: { now } }: HeldAccount,
  { status, reason }: FinalAccountMoveRequest,
  actorId: string,
  at: Date = new Date(),
): Stand {
  if (status === "approved") return { status, approvedBy: actorId, approvedAt: at };
  if (status === "draft") {
    const returned = { returnedBy: actorId, returnedAt: at, returnReason: reason };
    return { status, ...NOT_PREPARED, ...NOT_APPROVED, ...returned };
  }
  return {
    status,
    totalClientBilled: moneyToDecimalString(now.billed),
    totalClientPaid: moneyToDecimalString(now.paid),
    totalHotelCost: moneyToDecimalString(now.hotelCost),
    totalVendorCost: moneyToDecimalString(now.vendorCost),
    totalOtherCost: moneyToDecimalString(now.otherCost),
    ...{ preparedBy: actorId, preparedAt: at },
    ...NOT_APPROVED,
    ...NOT_RETURNED,
  };
}
