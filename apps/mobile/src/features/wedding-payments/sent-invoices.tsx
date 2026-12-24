import { clientAmount, formatShortDay, type WeddingPayments } from "@ampm/core";
import { DataTable, Icon, MoneyText, Row, StatusChip, Text, type DataTableColumn } from "@ampm/ui";
import { View } from "react-native";

import { Panel } from "@/components/panel";
import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { invoiceChip, sentInvoices, type SentInvoice } from "./payments.format";

const COLUMNS: readonly DataTableColumn<SentInvoice>[] = [
  {
    key: "invoice",
    header: "Invoice",
    width: 200,
    grow: true,
    render: ({ milestone, invoice, sentAt }) => (
      <View>
        <Text weight="extrabold">{invoice.number}</Text>
        <Text tone="muted" className="text-md">
          {`${milestone.name}. Sent ${formatShortDay(sentAt, new Date())}`}
        </Text>
      </View>
    ),
  },
  {
    key: "amount",
    header: "Amount",
    width: 130,
    render: ({ invoice }) => (
      <MoneyText amount={clientAmount(invoice.amount.minor)} weight="extrabold" />
    ),
  },
  {
    key: "status",
    header: "Status",
    width: 160,
    render: ({ milestone, invoice }) => (
      <StatusChip {...invoiceChip(invoice, milestone.payments, new Date())} size="sm" />
    ),
  },
];

const summaryOf = ({ milestone, invoice }: SentInvoice): string =>
  [
    `Invoice ${invoice.number}`,
    milestone.name,
    priceText(invoice.amount),
    invoiceChip(invoice, milestone.payments, new Date()).label,
  ].join(", ");

/** How the family pays, and where a GST invoice comes from. */
function HowTheyPay({ reference }: { readonly reference: string }) {
  return (
    <Row gap={2.5} align="start" className="border-t border-subtle pt-3.5">
      <Icon name="info" size="sm" />
      <Text tone="muted" className="min-w-0 flex-1 text-md">
        {`Paid by bank transfer with ${reference} as the reference. GST invoices come from your accounts software, not from here.`}
      </Text>
    </Row>
  );
}

export interface SentInvoicesProps {
  readonly projectId: string;
  readonly payments: WeddingPayments;
}

/**
 * The invoices the family has, the latest first (Admin-Invoices), each opening the part it is for.
 *
 *   <SentInvoices projectId={wedding.id} payments={payments} />
 */
export function SentInvoices({ projectId, payments }: SentInvoicesProps) {
  const link = usePageLink();
  const sent = sentInvoices(payments);
  return (
    <Panel title="Sent" testID="sent-invoices">
      {sent.length === 0 ? (
        <Text tone="muted">No invoice has gone to the family yet.</Text>
      ) : (
        <DataTable
          className="md:-mx-3"
          columns={COLUMNS}
          rows={sent}
          keyExtractor={({ invoice }) => invoice.id}
          rowLink={({ milestone }) => link(weddingMilestoneHref(projectId, milestone.id))}
          rowAccessibilityLabel={summaryOf}
          testID="sent-invoices-table"
        />
      )}
      <HowTheyPay reference={payments.reference} />
    </Panel>
  );
}
