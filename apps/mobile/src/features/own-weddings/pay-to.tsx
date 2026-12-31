import type { FamilyMilestonePage } from "@ampm/core";
import { Text, useLayoutAt } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { isToPay } from "./family-payment.format";
import { SayPaid } from "./say-paid";

export interface PayToProps {
  readonly page: FamilyMilestonePage;
}

/** Their word that it is paid, which a phone has at the page's foot, and what it does. */
function Paid({ page: { milestone, reference } }: PayToProps) {
  const isPhone = !useLayoutAt("md");
  if (!isToPay(milestone)) return null;
  return (
    <>
      {isPhone ? null : <SayPaid milestone={milestone} reference={reference} look="main" />}
      <Text className="text-sm">
        “I’ve paid” tells AMPM to look for it. No money moves in the app.
      </Text>
    </>
  );
}

/**
 * Where a payment that waits goes (CP-25, APayment, D-326): AMPM's bank account, to copy from, and what to write on the
 * transfer. Nothing once it is paid. Until AMPM has filled its account in, only the reference is there. The page's card
 * to act on, until they have said it is paid.
 *
 *   <PayTo page={page} />
 */
export function PayTo({ page }: PayToProps) {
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
    <Panel
      title="Pay by bank transfer"
      tone={isToPay(milestone) ? "ivory" : "night"}
      testID="payment-pay-to"
    >
      <FactRows items={items.map((item) => ({ ...item, isCopied: true }))} isStacked />
      <Text className="pb-1 text-md">
        {payTo
          ? "Write the reference on the transfer, so AMPM knows it’s yours."
          : "Write the reference on the transfer, so AMPM knows it’s yours. Ask AMPM for its account number if you don’t have it."}
      </Text>
      <Paid page={page} />
    </Panel>
  );
}
