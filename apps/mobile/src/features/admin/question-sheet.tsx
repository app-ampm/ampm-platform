import { useEffect, useState } from "react";

import type { QuestionKind, QuestionnaireQuestion } from "@ampm/core";
import { Button, Input, Select, Sheet, Stack } from "@ampm/ui";

import {
  buildQuestion,
  hasQuestionErrors,
  isChoiceKind,
  QUESTION_KIND_LABEL,
  QUESTION_KINDS,
  questionDraft,
  validateQuestion,
  type QuestionDraft,
  type QuestionErrors,
} from "./questionnaire.edit";

/** A question being written: a new one (null question) or one of the working copy's. */
export interface QuestionSheetTarget {
  readonly question: QuestionnaireQuestion | null;
}

export interface QuestionSheetProps {
  readonly target: QuestionSheetTarget | null;
  /** Every question's key, so a new one gets its own. */
  readonly takenKeys: readonly string[];
  readonly onDone: (question: QuestionnaireQuestion) => void;
  readonly onClose: () => void;
}

const KIND_OPTIONS = QUESTION_KINDS.map((kind) => ({
  value: kind,
  label: QUESTION_KIND_LABEL[kind],
}));

interface QuestionFieldsProps {
  readonly draft: QuestionDraft;
  readonly patch: (next: Partial<QuestionDraft>) => void;
  readonly errors: QuestionErrors | null;
}

/** The answers to pick from, one on each line. */
function OptionsField({ draft, patch, errors }: QuestionFieldsProps) {
  if (!isChoiceKind(draft.kind)) return null;
  return (
    <Input
      label="Answers to pick from"
      required
      multiline
      value={draft.options}
      onChangeText={(options) => patch({ options })}
      helpText="One on each line"
      errorText={errors?.options}
      testID="question-options"
    />
  );
}

function QuestionFields({ draft, patch, errors }: QuestionFieldsProps) {
  return (
    <Stack gap={4}>
      <Input
        label="Question"
        required
        value={draft.label}
        onChangeText={(label) => patch({ label })}
        errorText={errors?.label}
        testID="question-label"
      />
      <Select<QuestionKind>
        label="How it’s answered"
        value={draft.kind}
        options={KIND_OPTIONS}
        onChange={(kind) => patch({ kind })}
        testID="question-kind"
      />
      <OptionsField draft={draft} patch={patch} errors={errors} />
      <Input
        label="A tip for whoever asks"
        value={draft.help}
        onChangeText={(help) => patch({ help })}
        helpText="Shown under the question. You can leave it empty."
        errorText={errors?.help}
        testID="question-help"
      />
    </Stack>
  );
}

/**
 * Write or change one question of the lead questionnaire (TW-93, D-237). "Done" puts it in the working
 * copy; nothing is saved until the questionnaire is.
 */
export function QuestionSheet({ target, takenKeys, onDone, onClose }: QuestionSheetProps) {
  const [draft, setDraft] = useState<QuestionDraft>(questionDraft());
  const [showErrors, setShowErrors] = useState(false);
  useEffect(() => {
    if (target) {
      setDraft(questionDraft(target.question ?? undefined));
      setShowErrors(false);
    }
  }, [target]);
  const errors = validateQuestion(draft);
  const done = (): void => {
    if (hasQuestionErrors(errors)) return setShowErrors(true);
    onDone(buildQuestion(draft, takenKeys));
  };
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={target?.question ? "Change the question" : "Add a question"}
      testID="question-sheet"
      footer={
        <Button fullWidth onPress={done} testID="question-done">
          Done
        </Button>
      }
    >
      <QuestionFields
        draft={draft}
        patch={(next) => setDraft((prev) => ({ ...prev, ...next }))}
        errors={showErrors ? errors : null}
      />
    </Sheet>
  );
}
