import { useRemindFamily } from "@ampm/api-client";
import { isAppError, type StaffApproval } from "@ampm/core";
import { Button, useToast } from "@ampm/ui";

import { remindedWords, remindState } from "./tracker.format";

export interface RemindButtonProps {
  readonly projectId: string;
  readonly waiting: readonly StaffApproval[];
}

/**
 * One message to each of the family about everything they have not answered (AC-06.6), once a day at most:
 * the button says when today's has gone. Nothing while nothing waits.
 */
export function RemindButton({ projectId, waiting }: RemindButtonProps) {
  const toast = useToast();
  const remind = useRemindFamily(projectId);
  const state = remindState(waiting, new Date());
  if (!state) return null;
  const send = (): void =>
    remind.mutate(undefined, {
      onSuccess: ({ reminded }) => toast.show({ title: remindedWords(reminded), tone: "success" }),
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "That didn’t reach us. Try again.",
          tone: "danger",
        }),
    });
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={!state.canSend}
      loading={remind.isPending}
      onPress={send}
      testID="approvals-remind"
    >
      {state.label}
    </Button>
  );
}
