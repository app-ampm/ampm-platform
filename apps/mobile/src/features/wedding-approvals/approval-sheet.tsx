import type { StaffApproval, WeddingProjectStaffView } from "@ampm/core";
import { Button, Sheet } from "@ampm/ui";

import { useLast } from "@/features/weddings/use-last";

import { ApprovalDetails } from "./approval-details";
import { RecordAnswer } from "./record-answer";
import { useApprovalPermissions } from "./use-approval-permissions";
import { useRecordAnswer, type RecordAnswerForm } from "./use-record-answer";

/** What the sheet is open for: one approval to look at, or an answer to write down. */
export interface SheetTarget {
  /** Null while writing down an answer to one that is still to be chosen. */
  readonly approvalId: string | null;
  readonly isRecording: boolean;
}

interface FooterProps {
  readonly form: RecordAnswerForm;
  readonly isRecording: boolean;
  /** Turns the sheet to writing an answer down; left out for one that takes none, or who may not. */
  readonly onStart: (() => void) | undefined;
}

function Footer({ form, isRecording, onStart }: FooterProps) {
  if (isRecording) {
    return (
      <Button
        fullWidth
        loading={form.isPending}
        onPress={form.submit}
        testID="record-answer-submit"
      >
        {form.submitLabel}
      </Button>
    );
  }
  return onStart ? (
    <Button fullWidth variant="highlight" onPress={onStart} testID="record-answer-start">
      Write down their answer
    </Button>
  ) : null;
}

export interface ApprovalSheetProps {
  readonly wedding: WeddingProjectStaffView;
  /** Null while the sheet is closed. */
  readonly target: SheetTarget | null;
  readonly waiting: readonly StaffApproval[];
  readonly decided: readonly StaffApproval[];
  readonly onTarget: (target: SheetTarget | null) => void;
}

/**
 * One thing the family was asked (TW-43): when, who has said what and what shows it, and moving the day.
 * While it waits, an answer someone gave on a call or in a message is written down here for them.
 *
 *   <ApprovalSheet wedding={wedding} target={target} waiting={waiting} decided={decided} onTarget={setTarget} />
 */
export function ApprovalSheet(props: ApprovalSheetProps) {
  const { wedding, target, waiting, decided, onTarget } = props;
  const { canRecord } = useApprovalPermissions(wedding);
  const shown = useLast(target);
  const approval = [...waiting, ...decided].find(({ id }) => id === shown?.approvalId) ?? null;
  const isRecording = shown?.isRecording ?? false;
  const close = (): void => onTarget(null);
  const form = useRecordAnswer({ approval, open: target !== null, onClose: close });
  const choose = (approvalId: string): void => {
    // A message is kept with the one approval it proves.
    form.patch({ documentId: null });
    onTarget({ approvalId, isRecording: true });
  };
  const canStart = canRecord && approval?.status === "submitted";
  const start = approval && canStart ? () => choose(approval.id) : undefined;
  return (
    <Sheet
      open={target !== null}
      // Their message is on its way: the answer it proves is written down after it.
      onClose={form.isPending ? () => undefined : close}
      title={isRecording ? "Write down their answer" : (approval?.title ?? "Approval")}
      footer={<Footer form={form} isRecording={isRecording} onStart={start} />}
      testID="approval"
    >
      {isRecording ? (
        <RecordAnswer form={form} approval={approval} waiting={waiting} onChoose={choose} />
      ) : approval ? (
        <ApprovalDetails wedding={wedding} approval={approval} onClose={close} />
      ) : null}
    </Sheet>
  );
}
