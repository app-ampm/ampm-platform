import { useEffect, useState } from "react";

import { useMoveWedding, type WeddingMove } from "@ampm/api-client";
import { isAppError, WEDDING_HOLD_MESSAGE_MAX, type WeddingProjectStaffView } from "@ampm/core";
import { ConfirmSheet, Input, Stack, useToast } from "@ampm/ui";

import { reasonError } from "@/features/accounts/accounts.form";

import { moveWords, type WeddingVerb } from "./wedding-moves";

interface HoldDraft {
  readonly reason: string;
  readonly message: string;
}

const EMPTY: HoldDraft = { reason: "", message: "" };

const holdErrors = ({ reason, message }: HoldDraft) => ({
  reason: reasonError(reason),
  message:
    message.trim().length > WEDDING_HOLD_MESSAGE_MAX
      ? `Keep the message under ${WEDDING_HOLD_MESSAGE_MAX} characters.`
      : undefined,
});

/** What the API is sent: a hold with its reason, and its message where there is one. */
const bodyOf = (verb: WeddingVerb, { reason, message }: HoldDraft): WeddingMove =>
  verb === "hold"
    ? { verb, reason: reason.trim(), clientMessage: message.trim() || null }
    : { verb };

/** The hold's words, emptied each time the sheet opens. */
function useHoldDraft(verb: WeddingVerb | null) {
  const [draft, setDraft] = useState(EMPTY);
  const [showErrors, setShowErrors] = useState(false);
  useEffect(() => {
    if (verb === null) return;
    setDraft(EMPTY);
    setShowErrors(false);
  }, [verb]);
  const errors = holdErrors(draft);
  const isValid = !errors.reason && !errors.message;
  return { draft, setDraft, isValid, setShowErrors, errors: showErrors ? errors : undefined };
}

type HoldForm = ReturnType<typeof useHoldDraft>;

function HoldFields({ form }: { readonly form: HoldForm }) {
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
        testID="wedding-hold-reason"
      />
      <Input
        label="Message to the family"
        multiline
        value={draft.message}
        onChangeText={(message) => setDraft((prev) => ({ ...prev, message }))}
        helpText="They read it on their home page. Leave it empty to say only that it’s on hold."
        errorText={errors?.message}
        testID="wedding-hold-message"
      />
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
function useSubmit({ wedding, verb, onClose }: WeddingMoveSheetProps, form: HoldForm) {
  const toast = useToast();
  const move = useMoveWedding(wedding.id);
  const submit = (): void => {
    if (!verb || move.isPending) return;
    if (verb === "hold" && !form.isValid) return form.setShowErrors(true);
    const { done } = moveWords(verb, wedding);
    move.mutate(bodyOf(verb, form.draft), {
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
 * hold takes the team's own reason and, if the team likes, a message the family reads.
 *
 *   <WeddingMoveSheet wedding={wedding} verb={verb} onClose={() => setVerb(null)} />
 */
export function WeddingMoveSheet(props: WeddingMoveSheetProps) {
  const { wedding, verb, onClose } = props;
  const form = useHoldDraft(verb);
  const { submit, isPending } = useSubmit(props, form);
  // Closing, the sheet keeps the words it had.
  const [shown, setShown] = useState<WeddingVerb>("hold");
  if (verb !== null && verb !== shown) setShown(verb);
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
      {shown === "hold" ? <HoldFields form={form} /> : null}
    </ConfirmSheet>
  );
}
