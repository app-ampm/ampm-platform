import { useRemoveBudgetLine, useShareBudgetLines, useTakeBackBudgetAsk } from "@ampm/api-client";
import type { BudgetLineInternalView } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { weddingBudgetHref } from "@/features/weddings/weddings.format";
import { useBackTo } from "@/navigation/use-back-to";

import { verbWords, type LineVerb } from "./budget-line.format";

export interface LineVerbSheetProps {
  readonly projectId: string;
  readonly line: BudgetLineInternalView;
  /** What is asked about; null while the sheet is closed. */
  readonly verb: LineVerb | null;
  readonly onClose: () => void;
}

/** Asks before a question is taken back, a line is kept to the team or taken off; taken off, its page closes. */
export function LineVerbSheet({ projectId, line, verb, onClose }: LineVerbSheetProps) {
  const leave = useBackTo(weddingBudgetHref(projectId));
  const takeBack = useTakeBackBudgetAsk(projectId, line.id);
  const share = useShareBudgetLines(projectId);
  const remove = useRemoveBudgetLine(projectId);
  const change = useSheetChange(onClose);
  const shown = useLast(verb) ?? "take_back";
  const words = verbWords(shown, line);
  const isPending = takeBack.isPending || share.isPending || remove.isPending;
  const submit = (): void => {
    if (!verb || isPending) return;
    const said = { title: words.done, tone: "success" } as const;
    if (verb === "take_back") return change(takeBack, undefined, () => said);
    if (verb === "hide") {
      return change(share, { lineIds: [line.id], clientVisible: false }, () => said);
    }
    change(remove, line.id, () => {
      leave();
      return said;
    });
  };
  return (
    <ConfirmSheet
      open={verb !== null}
      onClose={onClose}
      title={words.title}
      description={words.description}
      confirmLabel={words.confirm}
      cancelLabel="Not now"
      destructive={shown === "remove"}
      loading={isPending}
      onConfirm={submit}
      testID="budget-verb"
    />
  );
}
