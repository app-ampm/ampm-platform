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

/** The options, one per line, for a question answered by picking. */
function OptionsField({ draft, patch, errors }: QuestionFieldsProps) {
  if (!isChoiceKind(draft.kind)) return null;
  return (
    <Input
      label="Options"
      required
      multiline
      value={draft.options}
      onChangeText={(options) => patch({ options })}
      helpText="One per line"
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
        label="Answered as"
        value={draft.kind}
        options={KIND_OPTIONS}
        onChange={(kind) => patch({ kind })}
        testID="question-kind"
      />
      <OptionsField draft={draft} patch={patch} errors={errors} />
      <Input
        label="Help for Sales"
        value={draft.help}
        onChangeText={(help) => patch({ help })}
        helpText="Optional, shown under the question"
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
      title={target?.question ? "Edit question" : "Add question"}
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
