import { clientAmount, type BudgetLineClientView } from "@ampm/core";
import { Card, ConfirmSheet, MoneyText, Text } from "@ampm/ui";
import { View } from "react-native";

import { alsoSeenBy, dueLabel, neededAfterYours } from "@/features/approvals/approvals.format";
import { ApprovePanel } from "@/features/approvals/approve-panel";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useKeptFlag } from "@/lib/kept-state";

import { priceOf, standsUntil, type FamilyAsk } from "./family-budget.format";
import { useBudgetAnswer } from "./use-budget-answer";

export interface BudgetQuestionProps {
  readonly line: BudgetLineClientView;
  readonly ask: FamilyAsk;
  /** Their wedding is on hold or finished, so it can only be read. */
  readonly isReadOnly: boolean;
}

interface SureSheetProps {
  readonly line: BudgetLineClientView;
  readonly price: string;
  /** Whoever must say yes after them; null when theirs settles it. */
  readonly needed: string | null;
  readonly isOpen: boolean;
  readonly isSending: boolean;
  readonly onYes: () => void;
  readonly onClose: () => void;
}

/** A yes locks the amount and can't be taken back here, so it is asked once more (D-250). */
function SureSheet({ line, price, needed, isOpen, isSending, onYes, onClose }: SureSheetProps) {
  const then = needed
    ? `It’s agreed once ${needed} says yes too.`
    : "That agrees the amount for your wedding.";
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      title={`Say yes to ${price}?`}
      description={`This is for ${line.title}. ${then} You can’t change your answer here afterwards.`}
      confirmLabel="Yes, approve it"
      cancelLabel="Not yet"
      loading={isSending}
      onConfirm={onYes}
      testID="budget-yes"
    />
  );
}

/** Yes, a change, or no. */
function Answers({ line, ask: { approval } }: Omit<BudgetQuestionProps, "isReadOnly">) {
  const readerId = useReaderId();
  const { pending, answer } = useBudgetAnswer(approval, readerId);
  const [isSure, setIsSure] = useKeptFlag(`approve-${approval.id}`);
  const close = (): void => setIsSure(false);
  const price = approval.amount ? priceOf(approval.amount) : "it";
  const next = `We’ll work on it and ask you again. ${alsoSeenBy(approval, readerId)}`.trim();
  return (
    <>
      <ApprovePanel
        recordId={approval.recordId}
        approval={approval}
        readerId={readerId}
        yes={{ label: `Yes to ${price}`, onPress: () => setIsSure(true) }}
        changes={{
          description: next,
          placeholder: "e.g. Fewer flowers on the stage, and more at the entrance",
          isSending: pending === "revision_requested",
          onSend: (comment, onDone) => answer({ decision: "revision_requested", comment }, onDone),
        }}
        no={{
          title: "Say no to this?",
          whyPlaceholder: "e.g. We’d rather do without it",
          isSending: pending === "rejected",
          onSend: (onDone, comment) => answer({ decision: "rejected", comment }, onDone),
        }}
        testID="budget"
      />
      <SureSheet
        line={line}
        price={price}
        needed={neededAfterYours(approval, readerId)}
        isOpen={isSure}
        isSending={pending === "approved"}
        onYes={() => answer({ decision: "approved" }, close)}
        onClose={close}
      />
    </>
  );
}

/** What AMPM asks them to agree to, on the page's ivory card: the amount as it was asked, by when, and the answers. */
export function BudgetQuestion({ line, ask, isReadOnly }: BudgetQuestionProps) {
  const { approval } = ask;
  const before = standsUntil(line);
  return (
    <Card tone="ivory" className="gap-4 p-5 md:px-9 md:py-8" testID="budget-question">
      <View className="flex-row flex-wrap items-center justify-between gap-x-5 gap-y-0.5">
        <Text weight="bold" accessibilityRole="header" aria-level={2} className="text-md">
          We’d like your yes to
        </Text>
        <Text className="text-sm" testID="budget-due">
          {dueLabel(approval.answerBy, new Date())}
        </Text>
      </View>
      {approval.amount ? (
        <MoneyText
          amount={clientAmount(approval.amount.minor)}
          variant="stat"
          weight="normal"
          className="text-5.5xl lg:text-6xl"
        />
      ) : null}
      {before ? <Text className="text-md">{before}</Text> : null}
      {isReadOnly ? null : <Answers line={line} ask={ask} />}
    </Card>
  );
}
