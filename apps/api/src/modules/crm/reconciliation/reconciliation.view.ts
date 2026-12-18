import type { ReconciliationItemView, SettlementLineView, ReconciledPaymentView } from "@ampm/core";

import { toClientMoney, toInternalMoney } from "../../../common/money.js";
import type { ReconciliationItemRow } from "./reconciliation.repository.js";

type LineRow = NonNullable<ReconciliationItemRow["settlementLine"]>;
type PaymentRow = NonNullable<ReconciliationItemRow["payment"]>;

function lineView(row: LineRow): SettlementLineView {
  return {
    id: row.id,
    entityId: row.entityId,
    lineType: row.lineType,
    orderId: row.orderId,
    settlementId: row.settlementId,
    amount: toClientMoney(row.amount),
    fee: row.fee ? toInternalMoney(row.fee) : null,
    tax: row.tax ? toInternalMoney(row.tax) : null,
    settledAt: row.settledAt?.toISOString() ?? null,
    reportDate: row.reportDate.toISOString().slice(0, 10),
  };
}

function paymentView(row: PaymentRow): ReconciledPaymentView {
  return {
    id: row.id,
    accountId: row.accountId,
    accountName: row.account.name,
    amount: toClientMoney(row.amount),
    status: row.status,
    providerRef: row.providerRef,
    relatedType: row.relatedType,
    relatedId: row.relatedId,
    paidAt: row.paidAt?.toISOString() ?? null,
  };
}

/**
 * A reconciliation item for Finance (RESTRICTED-FINANCE: `crm.payments.read`, FA and SA only). Amounts
 * the client paid are client money, as on the ledger; the gateway's fee and tax are internal money. The
 * route is the audience guard.
 */
export function toReconciliationItemView(
  row: ReconciliationItemRow,
  names: ReadonlyMap<string, string>,
): ReconciliationItemView {
  return {
    id: row.id,
    kind: row.kind,
    status: row.status,
    detectedAt: row.detectedAt.toISOString(),
    line: row.settlementLine ? lineView(row.settlementLine) : null,
    payment: row.payment ? paymentView(row.payment) : null,
    resolutionNote: row.resolutionNote,
    resolvedAt: row.resolvedAt?.toISOString() ?? null,
    resolvedByName: row.resolvedBy ? (names.get(row.resolvedBy) ?? null) : null,
  };
}
