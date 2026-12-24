import { View } from "react-native";

import type { WeddingBill } from "@ampm/core";
import { InternalFigure, ListItem, Row, StatusChip } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { costText } from "@/features/wedding-budget/budget.format";
import { weddingBillHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { billAbout, billChip, billSummary } from "./bills.format";

function BillMarks({ bill }: { readonly bill: WeddingBill }) {
  return (
    <Row gap={2} align="center" wrap className="shrink">
      <View>
        <StatusChip {...billChip(bill, new Date())} size="sm" />
      </View>
      <InternalFigure>{costText(bill.cost)}</InternalFigure>
    </Row>
  );
}

export interface BillRowsProps {
  readonly projectId: string;
  readonly bills: readonly WeddingBill[];
}

/** What a wedding's hotels and vendors asked AMPM to pay, each a way to its page, what is owed first. */
export function BillRows({ projectId, bills }: BillRowsProps) {
  const link = usePageLink();
  return (
    <RowList>
      {bills.map((bill) => (
        <ListItem
          key={bill.id}
          tone="plain"
          title={`${bill.supplier.name}, ${bill.number}`}
          titleLines={2}
          subtitle={billAbout(bill)}
          footer={<BillMarks bill={bill} />}
          showChevron
          {...link(weddingBillHref(projectId, bill.id))}
          accessibilityLabel={billSummary(bill, new Date())}
          testID={`bill-${bill.id}`}
        />
      ))}
    </RowList>
  );
}
