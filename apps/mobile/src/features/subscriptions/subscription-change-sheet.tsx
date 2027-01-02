import { useEffect, useState } from "react";

import {
  useChangeSubscription,
  type SubscriptionExtension,
  type SubscriptionMove,
} from "@ampm/api-client";
import { failureWords } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { reasonError } from "@/features/accounts/accounts.form";

import { daysError } from "./subscriptions.format";

/** A change TW-14 asks about before making it. */
export type SubscriptionChange = "suspend" | "resume" | "cancel" | "extend";

interface ChangeCopy {
  readonly title: string;
  readonly intro: string;
  readonly submit: string;
  readonly done: string;
}

const COPY: Readonly<Record<SubscriptionChange, ChangeCopy>> = {
  suspend: {
    title: "Pause the plan",
    intro: "The client keeps read-only access until the plan is resumed, and is told it is paused.",
    submit: "Pause plan",
    done: "Plan paused",
  },
  resume: {
    title: "Resume the plan",
    intro: "The client can open everything the plan includes again, and is told so.",
    submit: "Resume plan",
    done: "Plan resumed",
  },
  cancel: {
    title: "Cancel the plan",
    intro:
      "This cannot be undone: a cancelled plan is never reopened, and a new purchase starts a new one.",
    submit: "Cancel plan",
    done: "Plan cancelled",
  },
  extend: {
    title: "Extend the plan",
    intro:
      "Moves the end date later by whole days. A plan ending soon becomes active again once it ends past the notice period.",
    submit: "Extend plan",
    done: "Plan extended",
  },
};

interface Draft {
  readonly reason: string;
  readonly days: string;
}

const EMPTY: Draft = { reason: "", days: "30" };

function errorsOf(change: SubscriptionChange, draft: Draft) {
  return {
    reason: change === "resume" ? undefined : reasonError(draft.reason),
    days: change === "extend" ? daysError(draft.days) : undefined,
  };
}

const NO_ERRORS = { reason: undefined, days: undefined };

/** What the API is sent for the change: the verb, with its reason and days where it takes them. */
function bodyOf(
  change: SubscriptionChange,
  draft: Draft,
): SubscriptionMove | SubscriptionExtension {
  const reason = draft.reason.trim();
  if (change === "resume") return { verb: "resume" };
  if (change === "extend") return { verb: "extend", days: Number(draft.days.trim()), reason };
  return { verb: change, reason };
}

/** The draft, emptied each time the sheet opens on a change. */
function useDraft(change: SubscriptionChange | null) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [showErrors, setShowErrors] = useState(false);
  useEffect(() => {
    if (change) {
      setDraft(EMPTY);
      setShowErrors(false);
    }
  }, [change]);
  return { draft, setDraft, showErrors, setShowErrors };
}

/** The sheet's draft, validation and submission. */
function useChangeForm(
  subscriptionId: string,
  change: SubscriptionChange | null,
  onClose: () => void,
) {
  const toast = useToast();
  const mutation = useChangeSubscription(subscriptionId);
  const { draft, setDraft, showErrors, setShowErrors } = useDraft(change);
  const errors = change ? errorsOf(change, draft) : NO_ERRORS;
  const submit = (): void => {
    if (!change || mutation.isPending) return;
    if (errors.reason || errors.days) return setShowErrors(true);
    mutation.mutate(bodyOf(change, draft), {
      onSuccess: () => {
        toast.show({ title: COPY[change].done, tone: "success" });
        onClose();
      },
      onError: (error) =>
        toast.show({
          title: failureWords(error, "Could not change the plan"),
          tone: "danger",
        }),
    });
  };
  return {
    draft,
    setDraft,
    errors: showErrors ? errors : NO_ERRORS,
    pending: mutation.isPending,
    submit,
  };
}

type ChangeForm = ReturnType<typeof useChangeForm>;

/** The change's fields: days for an extension, and a reason for all but resuming. */
function ChangeFields({
  change,
  form,
}: {
  readonly change: SubscriptionChange | null;
  readonly form: ChangeForm;
}) {
  return (
    <>
      {change === "extend" ? (
        <Input
          label="Days to add"
          required
          keyboardType="number-pad"
          value={form.draft.days}
          onChangeText={(days) => form.setDraft((prev) => ({ ...prev, days }))}
          errorText={form.errors.days}
          testID="subscription-change-days"
        />
      ) : null}
      {change !== "resume" ? (
        <Input
          label="Reason"
          required
          multiline
          value={form.draft.reason}
          onChangeText={(reason) => form.setDraft((prev) => ({ ...prev, reason }))}
          helpText="Staff see it in the history; the client never does."
          errorText={form.errors.reason}
          testID="subscription-change-reason"
        />
      ) : null}
    </>
  );
}

export interface SubscriptionChangeSheetProps {
  readonly subscriptionId: string;
  /** The change asked about, or null while the sheet is closed. */
  readonly change: SubscriptionChange | null;
  readonly onClose: () => void;
}

/**
 * Confirms one change of a subscription (TW-14): pause and cancel take a reason, which only staff see;
 * the extension takes whole days and a reason; resuming takes nothing. What the client sees after it
 * is said before it is made.
 */
export function SubscriptionChangeSheet({
  subscriptionId,
  change,
  onClose,
}: SubscriptionChangeSheetProps) {
  const form = useChangeForm(subscriptionId, change, onClose);
  const copy = change ? COPY[change] : COPY.resume;
  return (
    <Sheet
      open={change !== null}
      onClose={onClose}
      title={copy.title}
      tone={change === "extend" ? "panel" : "ivory"}
      testID="subscription-change"
      footer={
        <Button
          // What takes something away from the client is a line, as pausing their account is.
          variant={change === "suspend" || change === "cancel" ? "destructive" : "primary"}
          fullWidth
          loading={form.pending}
          onPress={form.submit}
          testID="subscription-change-submit"
        >
          {copy.submit}
        </Button>
      }
    >
      <Stack gap={4}>
        <Text variant="body" tone="body">
          {copy.intro}
        </Text>
        <ChangeFields change={change} form={form} />
      </Stack>
    </Sheet>
  );
}
