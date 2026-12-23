import { useState } from "react";
import { View } from "react-native";

import { usePayBill, useTakeBillPaymentOff } from "@ampm/api-client";
import { stillOwed, type PaymentEntry, type WeddingBill } from "@ampm/core";
import { Button, InternalPanel, Row, Text } from "@ampm/ui";

import { costText } from "@/features/wedding-budget/budget.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { AskWhySheet } from "./ask-why-sheet";
import { billStanding } from "./bills.format";
import { takeOffWords } from "./milestone-steps";
import { MoneyMovedSheet } from "./money-moved-sheet";
import { MoneyRow, type MoneyAction } from "./money-rows";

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

function PaySheet({ projectId, bill, isOpen, onClose }: PaySheetProps) {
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

interface PaidRowsProps {
  readonly payments: readonly PaymentEntry[];
  /** Left out for one who only reads. */
  readonly onTakeOff: ((entry: PaymentEntry) => void) | undefined;
}

function PaidRows({ payments, onTakeOff }: PaidRowsProps) {
  const actionsOn = (entry: PaymentEntry): readonly MoneyAction[] =>
    onTakeOff
      ? [{ key: "off", label: "Take off", icon: "trash", onPress: () => onTakeOff(entry) }]
      : [];
  return (
    <View>
      {payments.map((payment, index) => (
        <MoneyRow
          key={payment.id}
          entry={payment}
          amount={costText(payment.amount)}
          isFirst={index === 0}
          actions={actionsOn(payment)}
        />
      ))}
    </View>
  );
}

export interface BillMoneyProps extends BillOf {
  readonly canPay: boolean;
}

/**
 * What AMPM has paid on a bill, payment by payment, and the way for Finance to write down one more (TW-81, D-325).
 *
 *   <BillMoney projectId={wedding.id} bill={bill} canPay={bills.canPay} />
 */
export function BillMoney({ projectId, bill, canPay }: BillMoneyProps) {
  const [isPaying, setIsPaying] = useState(false);
  const [takingOff, setTakingOff] = useState<PaymentEntry | null>(null);
  const { payments, status } = bill;
  const isOwed = status !== "cancelled" && status !== "paid";
  return (
    <InternalPanel testID="bill-money" className="md:rounded-3xl">
      <Text variant="heading" accessibilityRole="header">
        What we’ve paid
      </Text>
      <Text>{billStanding(bill, new Date())}</Text>
      <PaidRows payments={payments} onTakeOff={canPay ? setTakingOff : undefined} />
      {canPay && isOwed ? (
        <Row>
          <Button icon="rupee" onPress={() => setIsPaying(true)} testID="bill-pay">
            Write down a payment
          </Button>
        </Row>
      ) : null}
      <PaySheet
        projectId={projectId}
        bill={bill}
        isOpen={isPaying}
        onClose={() => setIsPaying(false)}
      />
      <TakeOffSheet
        projectId={projectId}
        bill={bill}
        target={takingOff}
        onClose={() => setTakingOff(null)}
      />
    </InternalPanel>
  );
}
