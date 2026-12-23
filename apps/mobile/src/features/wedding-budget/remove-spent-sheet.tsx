import { useRemoveCostEntry } from "@ampm/api-client";
import type { CostEntry } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { costText } from "./budget.format";

export interface RemoveSpentSheetProps {
  readonly projectId: string;
  readonly lineId: string;
  /** The cost asked about; null while the sheet is closed. */
  readonly entry: CostEntry | null;
  readonly onClose: () => void;
}

/** Asks before a cost written down by mistake is taken off. */
export function RemoveSpentSheet({ projectId, lineId, entry, onClose }: RemoveSpentSheetProps) {
  const remove = useRemoveCostEntry(projectId, lineId);
  const change = useSheetChange(onClose);
  const shown = useLast(entry);
  const submit = (): void => {
    if (!entry || remove.isPending) return;
    change(remove, entry.id, () => ({ title: "The cost is taken off", tone: "success" }));
  };
  const what = shown ? `${shown.description}, ${costText(shown.amount)}.` : "";
  return (
    <ConfirmSheet
      open={entry !== null}
      onClose={onClose}
      title="Take this cost off?"
      description={`${what} For one written down by mistake: what’s spent on the line comes down by it.`}
      confirmLabel="Take it off"
      cancelLabel="Keep it"
      destructive
      loading={remove.isPending}
      onConfirm={submit}
      testID="spent-remove"
    />
  );
}
