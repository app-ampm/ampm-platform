import { formatDay, type WeddingPayments } from "@ampm/core";
import { Section } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { priceText } from "@/features/wedding-budget/budget.format";

type CancelledInvoice = WeddingPayments["cancelled"][number];

const aboutOf = ({ milestoneName, issueDate, sentAt }: CancelledInvoice): string =>
  `${milestoneName}. From ${formatDay(issueDate)}${sentAt ? "" : ", never sent"}`;

/**
 * The invoices that were cancelled, the latest first, with why. They stay as the record; nothing is done with them.
 *
 *   <CancelledInvoices invoices={payments.cancelled} />
 */
export function CancelledInvoices({
  invoices,
}: {
  readonly invoices: WeddingPayments["cancelled"];
}) {
  if (invoices.length === 0) return null;
  return (
    <Section title="Cancelled" testID="cancelled-invoices">
      <FactRows
        items={invoices.map((invoice) => ({
          key: invoice.id,
          label: invoice.number,
          value: `${priceText(invoice.amount)}. ${aboutOf(invoice)}`,
          detail: invoice.cancelReason ? `“${invoice.cancelReason}”` : undefined,
        }))}
      />
    </Section>
  );
}
