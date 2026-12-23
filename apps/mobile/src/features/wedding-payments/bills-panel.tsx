import { useState } from "react";

import { useWeddingBills } from "@ampm/api-client";
import type { BudgetSide, WeddingBill, WeddingBillList, WeddingProjectStaffView } from "@ampm/core";
import { Button, InternalPanel, Row, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { costText } from "@/features/wedding-budget/budget.format";

import type { BillTarget } from "./bill-form";
import { BillSheet } from "./bill-sheet";
import { BillRows } from "./bill-rows";
import { ADD_BILL, billsTitle } from "./bills.format";
import { usePaymentPermissions } from "./use-payment-permissions";

interface BillsOf {
  readonly wedding: WeddingProjectStaffView;
}

/** The bills themselves, each a way to its page, what is owed first. */
function Bills({
  wedding,
  bills,
}: BillsOf & { readonly bills: readonly WeddingBill[] | undefined }) {
  if (!bills) return <Skeleton className="h-24 w-full" />;
  if (bills.length === 0) {
    return <Text tone="muted">None yet. What they ask AMPM to pay is written down here.</Text>;
  }
  return <BillRows projectId={wedding.id} bills={bills} />;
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
