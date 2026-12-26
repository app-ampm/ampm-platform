import { useAnswerClosingLeave } from "@ampm/api-client";
import type { ClosingItem } from "@ampm/core";

import { AskWhySheet, type AskWords } from "@/features/wedding-payments/ask-why-sheet";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { closingTitle } from "./closing-items";

export interface LeaveAnswer {
  readonly item: ClosingItem;
  readonly isAllowed: boolean;
}

const wordsOf = ({ item, isAllowed }: LeaveAnswer): AskWords =>
  isAllowed
    ? {
        title: "Can it stay open?",
        description: `The wedding can then be closed without “${closingTitle(item.key)}”. Whoever asked is told.`,
        confirm: "It can stay open",
        done: "It can stay open",
        why: "Why it can",
      }
    : {
        title: "Does it have to be settled?",
        description: "The wedding can’t be closed before it is. Whoever asked is told.",
        confirm: "It has to be settled",
        done: "It has to be settled",
        why: "Why it has to",
      };

export interface AnswerLeaveSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly answer: LeaveAnswer | null;
  readonly onClose: () => void;
}

/** A Super Admin's yes or no to closing without an item, with why (AC-15.6, D-427). */
export function AnswerLeaveSheet({ projectId, answer, onClose }: AnswerLeaveSheetProps) {
  const send = useAnswerClosingLeave(projectId);
  const change = useSheetChange(onClose);
  const words = answer && wordsOf(answer);
  const submit = (why: string): void => {
    if (!answer || !words) return;
    const { item, isAllowed } = answer;
    const { key, version } = item;
    const given = { key, version, isAllowed, answer: why };
    change(send, given, () => ({ title: words.done, tone: "success" }));
  };
  return (
    <AskWhySheet
      words={words}
      onClose={onClose}
      isPending={send.isPending}
      onConfirm={submit}
      testID="closing-answer"
    />
  );
}
