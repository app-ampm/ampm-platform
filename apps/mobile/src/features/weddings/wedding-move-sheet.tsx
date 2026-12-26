import { useEffect, useState } from "react";

import { useMoveWedding, type WeddingMove } from "@ampm/api-client";
import {
  isAppError,
  WEDDING_HOLD_MESSAGE_MAX,
  type WeddingProjectStaffView,
  type WeddingProjectStatus,
} from "@ampm/core";
import { ConfirmSheet, Input, Stack, useToast } from "@ampm/ui";

import { reasonError } from "@/features/accounts/accounts.form";

import { useLast } from "./use-last";
import { moveWords, type WeddingVerb } from "./wedding-moves";

interface ReasonDraft {
  readonly reason: string;
  readonly message: string;
}

const EMPTY: ReasonDraft = { reason: "", message: "" };

/** A hold and a step back say why; a hold may leave the family words of its own as well. */
const asksWhy = (verb: WeddingVerb | null): verb is "hold" | "take-back" =>
  verb === "hold" || verb === "take-back";

const reasonErrors = ({ reason, message }: ReasonDraft) => ({
  reason: reasonError(reason),
  message:
    message.trim().length > WEDDING_HOLD_MESSAGE_MAX
      ? `Keep the message under ${WEDDING_HOLD_MESSAGE_MAX} characters.`
      : undefined,
});

/** What the API is sent: a hold with its reason and its message where there is one, a step back from where and why. */
function bodyOf(verb: WeddingVerb, status: WeddingProjectStatus, draft: ReasonDraft): WeddingMove {
  const reason = draft.reason.trim();
  if (verb === "hold") return { verb, reason, clientMessage: draft.message.trim() || null };
  if (verb !== "take-back") return { verb };
  return { verb, from: status === "live" ? "live" : "ready", reason };
}

/** The words typed, emptied each time the sheet opens. */
function useReasonDraft(verb: WeddingVerb | null) {
  const [draft, setDraft] = useState(EMPTY);
  const [showErrors, setShowErrors] = useState(false);
  useEffect(() => {
    if (verb === null) return;
    setDraft(EMPTY);
    setShowErrors(false);
  }, [verb]);
  const errors = reasonErrors(draft);
  const isValid = !errors.reason && !errors.message;
  return { draft, setDraft, isValid, setShowErrors, errors: showErrors ? errors : undefined };
}

type ReasonForm = ReturnType<typeof useReasonDraft>;

interface ReasonFieldsProps {
  readonly verb: "hold" | "take-back";
  readonly form: ReasonForm;
}

function ReasonFields({ verb, form }: ReasonFieldsProps) {
  const { draft, setDraft, errors } = form;
  return (
    <Stack gap={4}>
      <Input
        label="Reason"
        required
        multiline
        value={draft.reason}
        onChangeText={(reason) => setDraft((prev) => ({ ...prev, reason }))}
        helpText="Only the team sees it."
        errorText={errors?.reason}
        testID={`wedding-${verb}-reason`}
      />
      {verb === "hold" ? (
        <Input
          label="Message to the family"
          multiline
          value={draft.message}
          onChangeText={(message) => setDraft((prev) => ({ ...prev, message }))}
          helpText="They read it on their home page. Leave it empty to say only that it’s on hold."
          errorText={errors?.message}
          testID="wedding-hold-message"
        />
      ) : null}
    </Stack>
  );
}

export interface WeddingMoveSheetProps {
  readonly wedding: WeddingProjectStaffView;
  /** The move asked about, or null while the sheet is closed. */
  readonly verb: WeddingVerb | null;
  readonly onClose: () => void;
}

/** Makes the move, says so and closes; a refusal says why and leaves the words as they were typed. */
function useSubmit({ wedding, verb, onClose }: WeddingMoveSheetProps, form: ReasonForm) {
  const toast = useToast();
  const move = useMoveWedding(wedding.id);
  const submit = (): void => {
    if (!verb || move.isPending) return;
    if (asksWhy(verb) && !form.isValid) return form.setShowErrors(true);
    const { done } = moveWords(verb, wedding);
    move.mutate(bodyOf(verb, wedding.status, form.draft), {
      onSuccess: () => {
        toast.show({ title: done, tone: "success" });
        onClose();
      },
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "That didn’t reach us. Try again.",
          tone: "danger",
        }),
    });
  };
  return { submit, isPending: move.isPending };
}

/**
 * Asks before a wedding's status is moved (D-307): what happens to the family's access and who is told. A
 * hold takes the team's own reason and, if the team likes, a message the family reads; a step back takes a reason.
 *
 *   <WeddingMoveSheet wedding={wedding} verb={verb} onClose={() => setVerb(null)} />
 */
export function WeddingMoveSheet(props: WeddingMoveSheetProps) {
  const { wedding, verb, onClose } = props;
  const form = useReasonDraft(verb);
  const { submit, isPending } = useSubmit(props, form);
  const shown = useLast(verb) ?? "hold";
  const words = moveWords(shown, wedding);
  return (
    <ConfirmSheet
      open={verb !== null}
      onClose={onClose}
      title={words.title}
      description={words.description}
      confirmLabel={words.confirm}
      loading={isPending}
      onConfirm={submit}
      testID="wedding-move"
    >
      {asksWhy(shown) ? <ReasonFields verb={shown} form={form} /> : null}
    </ConfirmSheet>
  );
}
