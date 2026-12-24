import { useState } from "react";
import { View } from "react-native";

import { useGiveBack, useTakePaymentOff } from "@ampm/api-client";
import type { Money, PaymentEntry, PaymentMilestone, ReceivedPayment } from "@ampm/core";
import { Button, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { priceText } from "@/features/wedding-budget/budget.format";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { AskWhySheet } from "./ask-why-sheet";
import type { MilestoneRights } from "./milestone-steps";
import { takeOffWords } from "./milestone-steps";
import { MoneyMovedSheet } from "./money-moved-sheet";
import { MoneyRow } from "./money-rows";

/** What is left of a payment once what was given back is taken from it. */
const leftOf = ({ amount, refunds }: ReceivedPayment): Money => ({
  ...amount,
  minor: refunds.reduce((left, refund) => left - refund.amount.minor, amount.minor),
});

interface SheetProps<T> {
  readonly projectId: string;
  readonly target: T | null;
  readonly onClose: () => void;
}

function GiveBackSheet({ projectId, target, onClose }: SheetProps<ReceivedPayment>) {
  const shown = useLast(target);
  const giveBack = useGiveBack(projectId, shown?.id ?? "");
  const left = shown ? leftOf(shown) : null;
  return (
    <MoneyMovedSheet
      isOpen={target !== null}
      onClose={onClose}
      title="Write down what was given back"
      about="Pay it from the bank first, then write it down here. The family reads that it was given back."
      left={left}
      most={left ?? undefined}
      earliest={shown?.paidOn}
      write={giveBack}
      said="What was given back is written down"
      testID="give-back-sheet"
    />
  );
}

function TakeOffSheet({ projectId, target, onClose }: SheetProps<PaymentEntry>) {
  const takeOff = useTakePaymentOff(projectId);
  const change = useSheetChange(onClose);
  const words = target && takeOffWords(target);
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

interface PaymentRowProps {
  readonly payment: ReceivedPayment;
  readonly isFirst: boolean;
  readonly canCorrect: boolean;
  readonly onGiveBack: (payment: ReceivedPayment) => void;
  readonly onTakeOff: (entry: PaymentEntry) => void;
}

/** One payment, and under it what AMPM gave back of it. One that some was given back of is not taken off. */
function PaymentRow({ payment, isFirst, canCorrect, onGiveBack, onTakeOff }: PaymentRowProps) {
  const { refunds } = payment;
  const takeOff = (entry: PaymentEntry) =>
    ({ key: "off", label: "Take off", icon: "trash", onPress: () => onTakeOff(entry) }) as const;
  const giveBack = {
    key: "back",
    label: "Give back",
    icon: "undo",
    onPress: () => onGiveBack(payment),
  } as const;
  const isLeft = leftOf(payment).minor > 0;
  const actions = [
    ...(isLeft ? [giveBack] : []),
    ...(refunds.length === 0 ? [takeOff(payment)] : []),
  ];
  return (
    <MoneyRow
      entry={payment}
      amount={priceText(payment.amount)}
      isFirst={isFirst}
      actions={canCorrect ? actions : []}
    >
      {refunds.length > 0 ? (
        <View className="mt-2 border-l border-subtle pl-3.5">
          {refunds.map((refund, index) => (
            <MoneyRow
              key={refund.id}
              entry={refund}
              amount={priceText(refund.amount)}
              kind="Given back:"
              isFirst={index === 0}
              actions={canCorrect ? [takeOff(refund)] : []}
            />
          ))}
        </View>
      ) : null}
    </MoneyRow>
  );
}

export interface MilestoneMoneyProps {
  readonly projectId: string;
  readonly milestone: PaymentMilestone;
  readonly rights: MilestoneRights;
  readonly onReceive: () => void;
}

/**
 * What the client has paid on one part, payment by payment (TW-82, D-325), with what was given back of each. The
 * bank's references are the team's to read.
 *
 *   <MilestoneMoney projectId={wedding.id} milestone={milestone} rights={rights} onReceive={open} />
 */
export function MilestoneMoney({ projectId, milestone, rights, onReceive }: MilestoneMoneyProps) {
  const [givingBack, setGivingBack] = useState<ReceivedPayment | null>(null);
  const [takingOff, setTakingOff] = useState<PaymentEntry | null>(null);
  const { payments, status } = milestone;
  // A part that is paid can still take more: it happens, and the bank has it.
  const add = rights.canReceive && status === "paid" && (
    <Button variant="ghost" size="sm" icon="plus" onPress={onReceive} testID="milestone-more">
      Another payment
    </Button>
  );
  return (
    <Panel title="What they’ve paid" trailing={add || undefined} testID="milestone-money">
      {payments.length === 0 ? <Text tone="muted">Nothing yet.</Text> : null}
      <View>
        {payments.map((payment, index) => (
          <PaymentRow
            key={payment.id}
            payment={payment}
            isFirst={index === 0}
            canCorrect={rights.canCorrect}
            onGiveBack={setGivingBack}
            onTakeOff={setTakingOff}
          />
        ))}
      </View>
      <GiveBackSheet
        projectId={projectId}
        target={givingBack}
        onClose={() => setGivingBack(null)}
      />
      <TakeOffSheet projectId={projectId} target={takingOff} onClose={() => setTakingOff(null)} />
    </Panel>
  );
}
