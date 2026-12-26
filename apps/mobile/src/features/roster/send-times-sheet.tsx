import { useSendTimes } from "@ampm/api-client";
import type { Shift } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { sendWords } from "./roster.format";

export interface SendTimesSheetProps {
  readonly projectId: string;
  readonly shifts: readonly Shift[];
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/**
 * Send everyone their times, once more is asked: those for whom something is new are told, and nobody else.
 *
 *   <SendTimesSheet projectId={projectId} shifts={shifts} isOpen={isOpen} onClose={close} />
 */
export function SendTimesSheet({ projectId, shifts, isOpen, onClose }: SendTimesSheetProps) {
  const send = useSendTimes(projectId);
  const change = useSheetChange(onClose);
  const words = useLast(sendWords(shifts)) ?? "";
  const submit = (): void => {
    if (send.isPending) return;
    change(send, undefined, () => ({ title: "Everyone has their times", tone: "success" }));
  };
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={onClose}
      title="Send everyone their times?"
      description={words}
      confirmLabel="Send them"
      cancelLabel="Not yet"
      loading={send.isPending}
      onConfirm={submit}
      testID="roster-send"
    />
  );
}
