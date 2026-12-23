import { useState } from "react";
import { View } from "react-native";

import { useWeddingBills } from "@ampm/api-client";
import type { BudgetSide, WeddingBill, WeddingBillList, WeddingProjectStaffView } from "@ampm/core";
import {
  Button,
  InternalFigure,
  InternalPanel,
  ListItem,
  Row,
  SectionError,
  Skeleton,
  Stack,
  StatusChip,
  Text,
} from "@ampm/ui";

import { costText } from "@/features/wedding-budget/budget.format";
import { weddingBillHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { BillTarget } from "./bill-form";
import { BillSheet } from "./bill-sheet";
import { ADD_BILL, billAbout, billChip, billsTitle, billSummary } from "./bills.format";
import { usePaymentPermissions } from "./use-payment-permissions";

function BillMarks({ bill }: { readonly bill: WeddingBill }) {
  return (
    <Row gap={2} align="center" wrap>
      <View>
        <StatusChip {...billChip(bill, new Date())} size="sm" />
      </View>
      <InternalFigure>{costText(bill.cost)}</InternalFigure>
    </Row>
  );
}

interface BillsOf {
  readonly wedding: WeddingProjectStaffView;
}

/** The bills themselves, each a way to its page, what is owed first. */
function Bills({
  wedding,
  bills,
}: BillsOf & { readonly bills: readonly WeddingBill[] | undefined }) {
  const link = usePageLink();
  if (!bills) return <Skeleton className="h-24 w-full" />;
  if (bills.length === 0) {
    return <Text tone="muted">None yet. What they ask AMPM to pay is written down here.</Text>;
  }
  return (
    <View accessibilityRole="list">
      {bills.map((bill) => (
        <ListItem
          key={bill.id}
          tone="plain"
          title={`${bill.supplier.name}, ${bill.number}`}
          titleLines={2}
          subtitle={billAbout(bill)}
          footer={<BillMarks bill={bill} />}
          showChevron
          {...link(weddingBillHref(wedding.id, bill.id))}
          accessibilityLabel={billSummary(bill, new Date())}
          testID={`bill-${bill.id}`}
        />
      ))}
    </View>
  );
}

interface HeadingProps {
  readonly title: string;
  readonly totals: WeddingBillList["totals"] | undefined;
  readonly writes: readonly BudgetSide[];
  readonly onAdd: (side: BudgetSide) => void;
}

/** What they come to, and a way to write one down for each side this person looks after. */
function BillsHeading({ title, totals, writes, onAdd }: HeadingProps) {
  return (
    <Row gap={3} justify="between" align="center" wrap>
      <Stack className="min-w-48 flex-1">
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        {totals && totals.billed.minor > 0 ? (
          <Text tone="muted">
            {`${costText(totals.billed)} asked for, ${costText(totals.paid)} paid`}
          </Text>
        ) : null}
      </Stack>
      <Row gap={2} wrap className="max-w-full">
        {writes.map((side) => (
          <Button
            key={side}
            variant="secondary"
            size="sm"
            icon="plus"
            onPress={() => onAdd(side)}
            testID={`bill-add-${side}`}
          >
            {ADD_BILL[side]}
          </Button>
        ))}
      </Row>
    </Row>
  );
}

/**
 * What a wedding's hotels and vendors ask AMPM to pay (TW-81, D-325), for those who may read each side's, inside the
 * panel that says no client sees it.
 *
 *   <BillsPanel wedding={wedding} />
 */
export function BillsPanel({ wedding }: BillsOf) {
  const { reads, writes } = usePaymentPermissions(wedding).bills;
  const title = billsTitle(reads);
  const bills = useWeddingBills(wedding.id);
  const [target, setTarget] = useState<BillTarget | null>(null);
  if (bills.isError && !bills.data) {
    return <SectionError title={title} error={bills.error} onRetry={() => void bills.refetch()} />;
  }
  return (
    <>
      <InternalPanel testID="wedding-bills" className="md:rounded-3xl">
        <BillsHeading title={title} totals={bills.data?.totals} writes={writes} onAdd={setTarget} />
        <Bills wedding={wedding} bills={bills.data?.items} />
      </InternalPanel>
      {writes.length > 0 ? (
        <BillSheet wedding={wedding} target={target} onClose={() => setTarget(null)} />
      ) : null}
    </>
  );
}
