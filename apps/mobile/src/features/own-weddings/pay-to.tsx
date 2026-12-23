import type { FamilyMilestonePage } from "@ampm/core";
import { Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

/**
 * Where a payment that waits goes (CP-25, D-326): AMPM's bank account, to copy from, and what to write on the
 * transfer. Nothing once it is paid. Until AMPM has filled its account in, only the reference is there.
 *
 *   <PayTo page={page} />
 */
export function PayTo({ page }: { readonly page: FamilyMilestonePage }) {
  const { milestone, payTo, reference } = page;
  if (milestone.status !== "invoiced") return null;
  const account = payTo
    ? [
        { key: "account-name", label: "Pay to", value: payTo.accountName },
        { key: "bank", label: "Bank", value: payTo.bankName },
        { key: "account-number", label: "Account", value: payTo.accountNumber },
        { key: "ifsc", label: "IFSC", value: payTo.ifsc },
      ]
    : [];
  const items = [...account, { key: "reference", label: "Reference", value: reference }];
  return (
    <Panel title="Pay by bank transfer" testID="payment-pay-to">
      <FactRows items={items.map((item) => ({ ...item, isCopied: true }))} />
      <Text tone="muted">
        {payTo
          ? "Write the reference on the transfer, so AMPM knows it’s yours."
          : "Write the reference on the transfer, so AMPM knows it’s yours. Ask AMPM for its account number if you don’t have it."}
      </Text>
    </Panel>
  );
}
