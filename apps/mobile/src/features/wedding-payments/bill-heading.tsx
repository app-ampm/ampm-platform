import { formatDay, type WeddingBill, type WeddingProjectStaffView } from "@ampm/core";
import { Button, Section, Stack } from "@ampm/ui";

import { FactRows, type FactRow } from "@/components/fact-rows";
import { costText } from "@/features/wedding-budget/budget.format";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { weddingBudgetLineHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { billChip, billStanding } from "./bills.format";

/** What one of the page's buttons opens. */
export type BillOpening = "pay" | "edit" | "cancel";

export interface BillHeadingProps {
  readonly wedding: WeddingProjectStaffView;
  readonly bill: WeddingBill;
  readonly canCorrect: boolean;
  readonly canPay: boolean;
  readonly onOpen: (opening: BillOpening) => void;
}

/** What can be done about it, at the top of the page: paying it, for whoever pays. */
export function BillActions({
  bill: { status },
  canCorrect,
  canPay,
  onOpen,
}: Omit<BillHeadingProps, "wedding">) {
  const isCancelled = status === "cancelled";
  return (
    <>
      {canCorrect && !isCancelled ? (
        <Button variant="secondary" onPress={() => onOpen("edit")} testID="bill-edit">
          Edit
        </Button>
      ) : null}
      {canPay && !isCancelled && status !== "paid" ? (
        <Button onPress={() => onOpen("pay")} testID="bill-pay">
          Write down a payment
        </Button>
      ) : null}
    </>
  );
}

/** The line of the budget it is spent on, with the way there for someone who reads the budget. */
function useLineFact({
  wedding,
  bill: { line },
}: Pick<BillHeadingProps, "wedding" | "bill">): FactRow | null {
  const link = usePageLink();
  const { canOpen } = useBudgetPermissions(wedding);
  if (!line) return null;
  return {
    key: "line",
    label: "On the budget",
    value: line.title,
    trailing: canOpen ? (
      <Button
        variant="link"
        size="sm"
        {...link(weddingBudgetLineHref(wedding.id, line.id))}
        accessibilityLabel={`Open ${line.title}`}
        testID="bill-line-link"
      >
        Open
      </Button>
    ) : undefined,
  };
}

/**
 * What one hotel or vendor asks for, under its name: where the bill stands, how much and by when, and the line of the
 * budget it is spent on. One nothing was paid on yet can be cancelled.
 *
 *   <BillHeading wedding={wedding} bill={bill} canCorrect={canCorrect} onOpen={setOpening} />
 */
export function BillHeading({
  wedding,
  bill,
  canCorrect,
  onOpen,
}: Omit<BillHeadingProps, "canPay">) {
  const now = new Date();
  const lineFact = useLineFact({ wedding, bill });
  const standing = { label: "Where it stands", value: billChip(bill, now).label };
  const items = [
    { key: "standing", ...standing, detail: billStanding(bill, now) },
    { key: "cost", label: "They ask for", value: costText(bill.cost) },
    { key: "from", label: "From", value: formatDay(bill.issueDate) },
    { key: "due", label: "Due", value: formatDay(bill.dueDate) },
    lineFact,
  ];
  return (
    <Section title={`Invoice ${bill.number}`} testID="bill-heading">
      <Stack gap={4}>
        <FactRows items={items.filter((item) => item !== null)} testID="bill-facts" />
        {canCorrect && bill.status === "issued" ? (
          <Button
            variant="link"
            size="sm"
            onPress={() => onOpen("cancel")}
            accessibilityLabel="Cancel the invoice"
            testID="bill-cancel"
          >
            Cancel it
          </Button>
        ) : null}
      </Stack>
    </Section>
  );
}
