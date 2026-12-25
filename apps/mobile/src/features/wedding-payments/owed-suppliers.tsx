import { use, useState } from "react";

import { useDueBills, useDueBillViews } from "@ampm/api-client";
import { formatShortDay, type DueBill, type PaymentsView } from "@ampm/core";
import { InternalFigure, InternalPanel, Stack, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { costText } from "@/features/wedding-budget/budget.format";
import { weddingBillHref } from "@/features/weddings/weddings.format";
import { TeamLookContext } from "@/navigation/team-look";
import { usePageLink } from "@/navigation/use-page-link";

import {
  billAmount,
  dueBillChip,
  dueBillSummary,
  NONE_OWED,
  openingView,
  owedDetail,
} from "./owed.format";
import { OwedList } from "./owed-list";
import { OwedPart, type OwedRow } from "./owed-part";

const TITLE = "To hotels and vendors";

/** What AMPM pays: in a box of its own among other cells, plain where the whole list says who sees it. */
function CostCell({ bill }: { readonly bill: DueBill }) {
  const isNewLook = use(TeamLookContext) !== null;
  const cost = costText(billAmount(bill));
  if (!isNewLook) return <InternalFigure>{cost}</InternalFigure>;
  return (
    <Text weight="extrabold" className="tabular-nums">
      {cost}
    </Text>
  );
}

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
    render: (bill) => <CostCell bill={bill} />,
  },
  {
    key: "status",
    header: "Now",
    width: 170,
    render: (bill) => <StatusMark {...dueBillChip(bill, new Date())} />,
  },
];

/** A phone's row of one, in the team's new look. */
function rowOf(bill: DueBill): OwedRow {
  const now = new Date();
  const { label, tone } = dueBillChip(bill, now);
  return {
    title: bill.supplierName,
    detail: owedDetail(`For ${bill.wedding.name}`, bill.dueDate, now),
    standing: label,
    isAlert: tone === "danger",
    trailing: <CostCell bill={bill} />,
  };
}

/**
 * What AMPM owes the hotels and vendors of every wedding (Admin-Payments, TW-82), inside the panel that says no
 * client sees it, each opening its invoice.
 *
 *   <OwedSuppliers />
 */
export function OwedSuppliers() {
  const link = usePageLink();
  const isNewLook = use(TeamLookContext) !== null;
  const views = useDueBillViews().data;
  const [picked, setPicked] = useState<PaymentsView | null>(null);
  const view = picked ?? openingView(views);
  const list = useDueBills(view, { keepPreviousData: true });
  const shared = {
    title: TITLE,
    view,
    onView: setPicked,
    views,
    list,
    columns: COLUMNS,
    linkTo: ({ id, wedding }: DueBill) => link(weddingBillHref(wedding.id, id)),
    summaryOf: (bill: DueBill) => dueBillSummary(bill, new Date()),
    none: NONE_OWED.suppliers[view],
    testID: "owed-bills",
  };
  if (isNewLook) return <OwedPart {...shared} rowOf={rowOf} isInternal partID="owed-suppliers" />;
  return (
    <InternalPanel testID="owed-suppliers" className="md:rounded-3xl">
      <Text variant="heading" accessibilityRole="header">
        {TITLE}
      </Text>
      <OwedList {...shared} />
    </InternalPanel>
  );
}
