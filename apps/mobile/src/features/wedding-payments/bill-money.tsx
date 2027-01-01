import { useState } from "react";

import { usePayBill, useTakeBillPaymentOff } from "@ampm/api-client";
import { stillOwed, type PaymentEntry, type WeddingBill } from "@ampm/core";
import { Section, Text } from "@ampm/ui";

import { costText } from "@/features/wedding-budget/budget.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { AskWhySheet } from "./ask-why-sheet";
import { takeOffWords } from "./milestone-steps";
import { MoneyMovedSheet } from "./money-moved-sheet";
import { MoneyRow, MoneyRows, type MoneyAction } from "./money-rows";

interface BillOf {
  readonly projectId: string;
  readonly bill: WeddingBill;
}

function TakeOffSheet({
  projectId,
  bill,
  target,
  onClose,
}: BillOf & { readonly target: PaymentEntry | null; readonly onClose: () => void }) {
  const takeOff = useTakeBillPaymentOff(projectId, bill.id);
  const change = useSheetChange(onClose);
  const words = target && takeOffWords(target, costText);
  return (
    <AskWhySheet
      words={words}
      onClose={onClose}
      isPending={takeOff.isPending}
      onConfirm={() => {
        if (!target || !words) return;
        change(takeOff, target.id, () => ({ title: words.done, tone: "success" }));
      }}
      testID="take-off-sheet"
    />
  );
}

interface PaySheetProps extends BillOf {
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** Writes down what left the bank for a bill. */
export function PaySheet({ projectId, bill, isOpen, onClose }: PaySheetProps) {
  const pay = usePayBill(projectId, bill.id);
  return (
    <MoneyMovedSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Write down a payment"
      about={`Pay ${bill.supplier.name} from the bank first, then write it down here.`}
      left={stillOwed(bill.cost, bill.paid)}
      overWords="Write it down if that is what left the bank."
      isInternal
      write={pay}
      said="The payment is written down"
      testID="pay-sheet"
    />
  );
}

export interface BillMoneyProps extends BillOf {
  readonly canPay: boolean;
}

/**
 * What AMPM has paid on a bill, payment by payment (TW-81, D-325). Finance takes off one that was written by mistake.
 *
 *   <BillMoney projectId={wedding.id} bill={bill} canPay={bills.canPay} />
 */
export function BillMoney({ projectId, bill, canPay }: BillMoneyProps) {
  const [takingOff, setTakingOff] = useState<PaymentEntry | null>(null);
  const { payments } = bill;
  const actionsOn = (entry: PaymentEntry): readonly MoneyAction[] =>
    canPay ? [{ key: "off", label: "Take off", onPress: () => setTakingOff(entry) }] : [];
  return (
    <Section title="What we’ve paid">
      {payments.length === 0 ? (
        <Text tone="muted">Nothing yet.</Text>
      ) : (
        <MoneyRows>
          {payments.map((payment) => (
            <MoneyRow
              key={payment.id}
              entry={payment}
              amount={costText(payment.amount)}
              actions={actionsOn(payment)}
            />
          ))}
        </MoneyRows>
      )}
      <TakeOffSheet
        projectId={projectId}
        bill={bill}
        target={takingOff}
        onClose={() => setTakingOff(null)}
      />
    </Section>
  );
}
