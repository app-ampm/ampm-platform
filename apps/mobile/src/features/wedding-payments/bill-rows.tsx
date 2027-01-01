import type { WeddingBill } from "@ampm/core";
import { ListItem, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { costText } from "@/features/wedding-budget/budget.format";
import { weddingBillHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { billAbout, billChip, billSummary } from "./bills.format";

/** What AMPM pays, in its own ink, over where that stands. */
function BillEnd({ bill }: { readonly bill: WeddingBill }) {
  return (
    <Stack className="shrink-0 items-end">
      <Text tone="inherit" className="text-md tabular-nums text-internal-ink">
        {costText(bill.cost)}
      </Text>
      <StatusMark {...billChip(bill, new Date())} />
    </Stack>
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
          title={bill.supplier.name}
          titleLines={2}
          subtitle={`Invoice ${bill.number}. ${billAbout(bill)}`}
          trailing={<BillEnd bill={bill} />}
          showChevron
          {...link(weddingBillHref(projectId, bill.id))}
          accessibilityLabel={billSummary(bill, new Date())}
          testID={`bill-${bill.id}`}
        />
      ))}
    </RowList>
  );
}
