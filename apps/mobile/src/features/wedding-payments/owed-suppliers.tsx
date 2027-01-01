import { useDueBills, type CursorListResult } from "@ampm/api-client";
import type { DueBill } from "@ampm/core";
import { InternalPanel, Section } from "@ampm/ui";

import { costText } from "@/features/wedding-budget/budget.format";
import { weddingBillHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { oneAfterTheOther } from "./owed-lists";
import { OwedRows, type OwedRow } from "./owed-rows";
import {
  billAmount,
  dueBillChip,
  dueBillSummary,
  NONE_OWED,
  owedEnd,
  type OwedWhen,
} from "./owed.format";

const TITLE: Readonly<Record<OwedWhen, string>> = {
  due: "We owe",
  later: "We owe later",
  paid: "What we have paid",
};

interface ListOfProps {
  readonly list: CursorListResult<DueBill>;
  readonly none: string;
}

function Bills({ list, none }: ListOfProps) {
  const link = usePageLink();
  const rowOf = (bill: DueBill): OwedRow => {
    const now = new Date();
    const { id, wedding, supplierName, number, dueDate } = bill;
    return {
      id,
      title: supplierName,
      detail: `For ${wedding.name}, ${costText(billAmount(bill))}`,
      number,
      end: owedEnd(dueBillChip(bill, now), dueDate, now),
      link: link(weddingBillHref(wedding.id, id)),
      spoken: dueBillSummary(bill, now),
    };
  };
  return <OwedRows list={list} rowOf={rowOf} none={none} testID="owed-bills" />;
}

/** What is late, then what is to be paid within 30 days. */
function DueNow() {
  const list = oneAfterTheOther(useDueBills("late"), useDueBills("soon"));
  return <Bills list={list} none={NONE_OWED.suppliers.soon} />;
}

function OneView({ view }: { readonly view: "later" | "paid" }) {
  return <Bills list={useDueBills(view)} none={NONE_OWED.suppliers[view]} />;
}

export interface OwedSuppliersProps {
  readonly when: OwedWhen;
  /** At the side of what families owe, under a smaller heading. */
  readonly isSide: boolean;
}

/**
 * What AMPM owes the hotels and vendors of every wedding (ADue, TW-82), behind the lock that says no client sees it,
 * each opening its invoice.
 *
 *   <OwedSuppliers when="due" isSide />
 */
export function OwedSuppliers({ when, isSide }: OwedSuppliersProps) {
  return (
    <Section
      title={TITLE[when]}
      titleClassName={isSide ? "lg:text-3xl" : undefined}
      testID="owed-suppliers"
    >
      <InternalPanel look="page">
        {when === "due" ? <DueNow /> : <OneView key={when} view={when} />}
      </InternalPanel>
    </Section>
  );
}
