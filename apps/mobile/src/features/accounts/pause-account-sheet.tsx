import { useEffect, useState } from "react";

import { useChangeAccountAccess } from "@ampm/api-client";
import { failureWords, type AccountStandingView } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { reasonError } from "./accounts.form";

/** The reason being typed, emptied each time the sheet opens, and sending it. */
function usePauseForm(accountId: string, open: boolean, onClose: () => void) {
  const toast = useToast();
  const change = useChangeAccountAccess(accountId);
  const [reason, setReason] = useState("");
  const [showError, setShowError] = useState(false);
  useEffect(() => {
    if (!open) return;
    setReason("");
    setShowError(false);
  }, [open]);
  const error = reasonError(reason);
  const submit = (): void => {
    if (change.isPending) return;
    if (error) return setShowError(true);
    change.mutate(
      { verb: "suspend", reason: reason.trim() },
      {
        onSuccess: () => {
          toast.show({ title: "Account paused", tone: "success" });
          onClose();
        },
        onError: (failure) =>
          toast.show({
            title: failureWords(failure, "We couldn’t pause the account"),
            tone: "danger",
          }),
      },
    );
  };
  return {
    reason,
    setReason,
    error: showError ? error : undefined,
    pending: change.isPending,
    submit,
  };
}

export interface PauseAccountSheetProps {
  readonly account: Pick<AccountStandingView, "id" | "name">;
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * Pauses a client's account (D-267): what happens to them is said first, then the reason, which only the
 * team sees.
 *
 *   <PauseAccountSheet account={account} open={open} onClose={close} />
 */
export function PauseAccountSheet({ account, open, onClose }: PauseAccountSheetProps) {
  const form = usePauseForm(account.id, open, onClose);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Pause ${account.name}’s account`}
      tone="ivory"
      testID="pause-account"
      footer={
        <Button
          variant="destructive"
          fullWidth
          loading={form.pending}
          onPress={form.submit}
          testID="pause-account-submit"
        >
          Pause the account
        </Button>
      }
    >
      <Stack gap={4}>
        <Text variant="body" tone="body">
          Everyone on the account is signed out straight away, and can’t sign in until you open it
          again. We tell them it’s paused, without the reason. Nothing they saved is lost.
        </Text>
        <Input
          label="Reason"
          required
          multiline
          value={form.reason}
          onChangeText={form.setReason}
          helpText="Only the team sees it. The client never does."
          errorText={form.error}
          testID="pause-account-reason"
        />
      </Stack>
    </Sheet>
  );
}
