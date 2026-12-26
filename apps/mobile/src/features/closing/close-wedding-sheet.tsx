import { useMoveWedding } from "@ampm/api-client";
import { formatDay } from "@ampm/core";

import { AskWhySheet, type AskWords } from "@/features/wedding-payments/ask-why-sheet";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export type LastStep = "close" | "reopen";

const wordsOf = (step: LastStep, readUntil: string): AskWords =>
  step === "close"
    ? {
        title: "Close this wedding?",
        description: `Nobody can change anything on it after this. The family is told, and can read and download everything until ${formatDay(readUntil)}. Nothing is deleted.`,
        confirm: "Close the wedding",
        done: "The wedding is closed",
      }
    : {
        title: "Open this wedding again?",
        description:
          "The team can settle what came after all, and close it again. The team is told; the family isn’t.",
        confirm: "Open it again",
        done: "The wedding is open again",
        why: "Why it opens again",
        maxLength: 255,
      };

export interface CloseWeddingSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly step: LastStep | null;
  /** The last day the family would read it, closed today. */
  readonly readUntil: string;
  readonly onClose: () => void;
}

/** Asks before a wedding is closed, or opened again by a Super Admin with why (AC-15.5, D-427). */
export function CloseWeddingSheet({ projectId, step, readUntil, onClose }: CloseWeddingSheetProps) {
  const move = useMoveWedding(projectId);
  const change = useSheetChange(onClose);
  const words = step && wordsOf(step, readUntil);
  const submit = (reason: string): void => {
    if (!step || !words) return;
    const given = step === "close" ? ({ verb: "close" } as const) : { verb: step, reason };
    change(move, given, () => ({ title: words.done, tone: "success" }));
  };
  return (
    <AskWhySheet
      words={words}
      onClose={onClose}
      isPending={move.isPending}
      onConfirm={submit}
      testID="closing-last"
    />
  );
}
