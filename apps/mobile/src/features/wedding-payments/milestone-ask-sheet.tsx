import { useRouter } from "expo-router";

import { useCancelInvoice, useMilestoneStep, useSendInvoice } from "@ampm/api-client";
import type { PaymentMilestone } from "@ampm/core";
import type { ToastOptions } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { weddingPaymentsHref } from "@/features/weddings/weddings.format";

import { AskWhySheet } from "./ask-why-sheet";
import { askWords, type MilestoneAsk } from "./milestone-steps";

export interface MilestoneAskSheetProps {
  readonly projectId: string;
  readonly milestone: PaymentMilestone;
  /** What is asked; null while the sheet is closed. */
  readonly ask: MilestoneAsk | null;
  readonly onClose: () => void;
}

/** Takes the step that was confirmed. One that is taken off has no page any more, so its page closes too. */
function useTakeStep({ projectId, milestone, ask, onClose }: MilestoneAskSheetProps) {
  const router = useRouter();
  const step = useMilestoneStep(projectId, milestone.id);
  const send = useSendInvoice(projectId, milestone.invoice?.id ?? "");
  const cancel = useCancelInvoice(projectId, milestone.invoice?.id ?? "");
  const change = useSheetChange(onClose);
  const take = (reason: string): void => {
    if (!ask) return;
    const title = askWords(ask, milestone, new Date()).done;
    const said = (): ToastOptions => ({ title, tone: "success" });
    if (ask === "send") return change(send, undefined, said);
    if (ask === "cancel") return change(cancel, { reason }, said);
    if (ask === "waive") return change(step, { step: ask, reason }, said);
    change(step, { step: ask }, () => {
      if (ask === "remove") router.replace(weddingPaymentsHref(projectId));
      return said();
    });
  };
  return { take, isPending: [step, send, cancel].some(({ isPending }) => isPending) };
}

/**
 * Asks before a part is let go, taken up again or taken off, before the family is reminded, and before its
 * invoice is sent or cancelled (TW-81, TW-82, D-325).
 *
 *   <MilestoneAskSheet projectId={wedding.id} milestone={milestone} ask="send" onClose={close} />
 */
export function MilestoneAskSheet(props: MilestoneAskSheetProps) {
  const { milestone, ask, onClose } = props;
  const { take, isPending } = useTakeStep(props);
  return (
    <AskWhySheet
      words={ask && askWords(ask, milestone, new Date())}
      onClose={onClose}
      isPending={isPending}
      onConfirm={take}
      testID="milestone-ask"
    />
  );
}
