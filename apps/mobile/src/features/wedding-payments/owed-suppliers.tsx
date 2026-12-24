import { useState } from "react";

import { useDueBills, useDueBillViews } from "@ampm/api-client";
import { formatShortDay, type DueBill, type PaymentsView } from "@ampm/core";
import {
  InternalFigure,
  InternalPanel,
  Stack,
  StatusChip,
  Text,
  type DataTableColumn,
} from "@ampm/ui";

import { costText } from "@/features/wedding-budget/budget.format";
import { weddingBillHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { billAmount, dueBillChip, dueBillSummary, NONE_OWED, openingView } from "./owed.format";
import { OwedList } from "./owed-list";

const TITLE = "To hotels and vendors";

const COLUMNS: readonly DataTableColumn<DueBill>[] = [
  {
    key: "to",
    header: "To",
    width: 200,
    grow: true,
    render: ({ supplierName, number, wedding }) => (
      <Stack>
        <Text weight="bold" numberOfLines={2}>
          {supplierName}
        </Text>
        <Text tone="muted" className="text-md" numberOfLines={2}>
          {`${number}, for ${wedding.name}`}
        </Text>
      </Stack>
    ),
  },
  {
    key: "due",
    header: "Due",
    width: 90,
    render: ({ dueDate }) => (
      <Text className="tabular-nums">{formatShortDay(dueDate, new Date())}</Text>
    ),
  },
  {
    key: "amount",
    header: "We pay",
    width: 120,
    render: (bill) => <InternalFigure>{costText(billAmount(bill))}</InternalFigure>,
  },
  {
    key: "status",
    header: "Now",
    width: 170,
    render: (bill) => <StatusChip {...dueBillChip(bill, new Date())} size="sm" />,
  },
];

/**
 * What AMPM owes the hotels and vendors of every wedding (Admin-Payments, TW-82), inside the panel that says no
 * client sees it, each opening its invoice.
 *
 *   <OwedSuppliers />
 */
export function OwedSuppliers() {
  const link = usePageLink();
  const views = useDueBillViews().data;
  const [picked, setPicked] = useState<PaymentsView | null>(null);
  const view = picked ?? openingView(views);
  const list = useDueBills(view, { keepPreviousData: true });
  return (
    <InternalPanel testID="owed-suppliers" className="md:rounded-3xl">
      <Text variant="heading" accessibilityRole="header">
        {TITLE}
      </Text>
      <OwedList
        title={TITLE}
        view={view}
        onView={setPicked}
        views={views}
        list={list}
        columns={COLUMNS}
        linkTo={({ id, wedding }) => link(weddingBillHref(wedding.id, id))}
        summaryOf={(bill) => dueBillSummary(bill, new Date())}
        none={NONE_OWED.suppliers[view]}
        testID="owed-bills"
      />
    </InternalPanel>
  );
}
