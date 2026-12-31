import { useState } from "react";

import { useWeddingBills } from "@ampm/api-client";
import type { BudgetSide, WeddingBill, WeddingBillList, WeddingProjectStaffView } from "@ampm/core";
import {
  Button,
  InternalPanel,
  Row,
  Section,
  SectionError,
  Skeleton,
  Text,
  useLayoutAt,
} from "@ampm/ui";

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

/** What they come to; nothing while there is none. */
const totalsOf = ({ totals: { billed, paid } }: WeddingBillList): string | undefined =>
  billed.minor > 0 ? `${costText(billed)} asked for, ${costText(paid)} paid` : undefined;

interface AddBillsProps {
  readonly writes: readonly BudgetSide[];
  readonly onAdd: (side: BudgetSide) => void;
}

/** A way to write one down for each side this person looks after. */
function AddBills({ writes, onAdd }: AddBillsProps) {
  if (writes.length === 0) return null;
  return (
    <Row gap={2} wrap>
      {writes.map((side) => (
        <Button
          key={side}
          variant="secondary"
          size="sm"
          onPress={() => onAdd(side)}
          testID={`bill-add-${side}`}
        >
          {ADD_BILL[side]}
        </Button>
      ))}
    </Row>
  );
}

/**
 * What a wedding's hotels and vendors ask AMPM to pay (TW-81, AInvoices' "Bills we've had", D-325), for those who may
 * read each side's, under the lock that says no client sees it.
 *
 *   <BillsPanel wedding={wedding} />
 */
export function BillsPanel({ wedding }: BillsOf) {
  const { reads, writes } = usePaymentPermissions(wedding).bills;
  const title = billsTitle(reads);
  const bills = useWeddingBills(wedding.id);
  const [target, setTarget] = useState<BillTarget | null>(null);
  const isPhone = !useLayoutAt("md");
  if (bills.isError && !bills.data) {
    return <SectionError title={title} error={bills.error} onRetry={() => void bills.refetch()} />;
  }
  const add = <AddBills writes={writes} onAdd={setTarget} />;
  return (
    <>
      <InternalPanel look="page" testID="wedding-bills">
        <Section
          title={title}
          lead={bills.data && totalsOf(bills.data)}
          trailing={isPhone ? undefined : add}
        >
          <Bills wedding={wedding} bills={bills.data?.items} />
          {isPhone ? add : null}
        </Section>
      </InternalPanel>
      {writes.length > 0 ? (
        <BillSheet wedding={wedding} target={target} onClose={() => setTarget(null)} />
      ) : null}
    </>
  );
}
