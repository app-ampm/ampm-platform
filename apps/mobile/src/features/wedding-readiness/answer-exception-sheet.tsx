import { useState } from "react";

import { useAnswerException } from "@ampm/api-client";
import { Button, FactList, Input, Sheet, Stack } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { MomentFields } from "@/features/wedding-day/moment-fields";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  ANSWER_LABELS as LABELS,
  ANSWER_ORDER,
  answerBody,
  answerDraft,
  answerErrors,
  type AnswerErrors,
  type CheckOfFunction,
} from "./exception-form";
import { exceptionFacts } from "./readiness.format";

const TEXT_MAX = 1000;
const NO_ERRORS: Partial<AnswerErrors> = {};

export interface AnswerExceptionSheetProps {
  readonly projectId: string;
  /** Null while the sheet is closed. */
  readonly target: CheckOfFunction | null;
  readonly onClose: () => void;
}

function useAnswer({ projectId, target, onClose }: AnswerExceptionSheetProps) {
  const isOpen = target !== null;
  const opened = useAtOpening(isOpen, target);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(isOpen, opened, answerDraft);
  /** Which of the two answers was pressed last: a no is not held up by a time. */
  const [isAllowed, setIsAllowed] = useState(true);
  const answer = useAnswerException(projectId);
  const change = useSheetChange(onClose);
  const checks = useBlockedSave(LABELS, ANSWER_ORDER);
  const send = (allowed: boolean): void => {
    if (!opened || answer.isPending) return;
    const errors = answerErrors(draft, allowed, new Date());
    setIsAllowed(allowed);
    setShowErrors(hasErrors(errors));
    if (checks.blocked(errors)) return;
    const { check } = opened;
    change(answer, { checkId: check.id, answer: answerBody(draft, allowed, check) }, () => ({
      title: allowed ? "Allowed for now" : "They know you said no",
      tone: "success",
    }));
  };
  const errors = showErrors ? answerErrors(draft, isAllowed, new Date()) : NO_ERRORS;
  const { fieldRef } = checks;
  return { opened, draft, patch, errors, fieldRef, isPending: answer.isPending, send };
}

type Answer = ReturnType<typeof useAnswer>;

function Actions({ form: { send, isPending } }: { readonly form: Answer }) {
  return (
    <Stack gap={2.5}>
      <Button fullWidth loading={isPending} onPress={() => send(true)} testID="exception-allow">
        Allow it for now
      </Button>
      <Button
        fullWidth
        variant="secondary"
        disabled={isPending}
        onPress={() => send(false)}
        testID="exception-refuse"
      >
        Don’t allow
      </Button>
    </Stack>
  );
}

/**
 * A Super Admin's answer to somebody who asks to go live without a check, always with a reason (AC-13.2, D-402).
 *
 *   <AnswerExceptionSheet projectId={projectId} target={target} onClose={close} />
 */
export function AnswerExceptionSheet(props: AnswerExceptionSheetProps) {
  const form = useAnswer(props);
  const { opened, draft, patch, errors, fieldRef } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title="An exception"
      footer={<Actions form={form} />}
      testID="exception-answer-sheet"
    >
      <Stack gap={4}>
        {opened ? <FactList items={exceptionFacts(opened, new Date())} /> : null}
        <Input
          label={LABELS.answer}
          required
          multiline
          value={draft.answer}
          onChangeText={(answer) => patch({ answer })}
          errorText={errors.answer}
          helpText="They read it, and it is kept in the history"
          maxLength={TEXT_MAX}
          ref={fieldRef("answer")}
          testID="exception-answer"
        />
        <MomentFields
          label={LABELS.day}
          moment={draft}
          onChange={patch}
          errors={errors}
          fieldRef={fieldRef}
          testID="exception-answer"
        />
      </Stack>
    </Sheet>
  );
}
