import { formatShortDay, type PaymentMilestone, type WeddingPayments } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";
import { priceText } from "@/features/wedding-budget/budget.format";
import { weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { invoiceStep, milestoneChip, THE_REST } from "./payments.format";

/**
 * The day it is due by, as the family reads it. An invoice that is sent moves it to its own day; one that is still a
 * draft moves nothing yet.
 */
const dayOf = ({ dueDate }: PaymentMilestone): string =>
  dueDate ? formatShortDay(dueDate, new Date()) : "No day yet";

const amountOf = ({ amount }: PaymentMilestone): string => (amount ? priceText(amount) : THE_REST);

const COLUMNS: readonly DataTableColumn<PaymentMilestone>[] = [
  {
    key: "name",
    header: "For",
    width: 150,
    grow: true,
    render: ({ name }) => (
      <Text weight="semibold" tone="primary" className="text-md">
        {name}
      </Text>
    ),
  },
  {
    key: "invoice",
    header: "Invoice",
    width: 140,
    minWidth: 112,
    render: ({ invoice }) => (
      <Text tone={invoice ? "body" : "muted"} className="text-md">
        {invoice?.number ?? "Not made yet"}
      </Text>
    ),
  },
  {
    key: "amount",
    header: "Amount",
    width: 126,
    render: (milestone) => (
      <Text tone="primary" className="text-md tabular-nums">
        {amountOf(milestone)}
      </Text>
    ),
  },
  {
    key: "due",
    header: "Due",
    width: 114,
    minWidth: 88,
    render: (milestone) => <Text className="text-md">{dayOf(milestone)}</Text>,
  },
  {
    key: "status",
    header: "Where it stands",
    width: 164,
    minWidth: 120,
    render: (milestone) => <StatusMark {...invoiceStep(milestone, new Date())} />,
  },
];

const summaryOf = (milestone: PaymentMilestone): string =>
  [
    milestone.name,
    milestone.invoice ? `invoice ${milestone.invoice.number}` : "no invoice yet",
    amountOf(milestone),
    milestoneChip(milestone, new Date()).label,
  ].join(", ");

export interface MilestonesTableProps {
  readonly projectId: string;
  readonly payments: Pick<WeddingPayments, "milestones">;
}

/**
 * The parts a client pays in, in the order they fall due, each with its invoice and where that stands (AInvoices' "To
 * the family"). Each opens its page.
 *
 *   <MilestonesTable projectId={wedding.id} payments={payments} />
 */
export function MilestonesTable({ projectId, payments }: MilestonesTableProps) {
  const link = usePageLink();
  return (
    <TablePanel>
      <DataTable
        columns={COLUMNS}
        rows={payments.milestones}
        keyExtractor={({ id }) => id}
        rowLink={({ id }) => link(weddingMilestoneHref(projectId, id))}
        rowAccessibilityLabel={summaryOf}
        testID="milestones-table"
      />
    </TablePanel>
  );
}
