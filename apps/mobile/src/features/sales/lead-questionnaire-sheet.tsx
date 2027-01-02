import { useState } from "react";

import { useAddLeadActivity } from "@ampm/api-client";
import {
  failureWords,
  type LeadQuestionnaireResponse,
  type LeadQuestionnaireTemplate,
  type QuestionnaireQuestion,
} from "@ampm/core";
import { Button, Callout, FilterChip, Input, Row, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { useFieldFocus } from "@/features/hotels-admin/use-field-focus";

import {
  buildQuestionnaire,
  questionnaireDraft,
  type AnswerDraft,
  type QuestionnaireDraft,
} from "./lead-questionnaire.form";

type FieldRef = ReturnType<ReturnType<typeof useFieldFocus<string>>["fieldRef"]>;

interface QuestionProps {
  readonly question: QuestionnaireQuestion;
  readonly value: AnswerDraft | undefined;
  readonly onChange: (value: AnswerDraft) => void;
  readonly errorText: string | undefined;
  /** Puts the cursor in it, where it is typed. */
  readonly fieldRef: FieldRef;
}

/** One option question as chips: one picked, or several; a check marks each, not colour alone. */
function ChoiceQuestion({ question, value, onChange }: QuestionProps) {
  const multi = question.kind === "multi_choice";
  const picked = Array.isArray(value) ? value : value ? [value] : [];
  const toggle = (option: string): void => {
    if (!multi) return onChange(picked.includes(option) ? "" : option);
    onChange(picked.includes(option) ? picked.filter((o) => o !== option) : [...picked, option]);
  };
  return (
    <Stack gap={2}>
      <Text variant="label" tone="body">
        {question.label}
      </Text>
      {question.help ? (
        <Text variant="bodySmall" tone="muted">
          {question.help}
        </Text>
      ) : null}
      <Row gap={2} wrap testID={`questionnaire-${question.key}`}>
        {(question.options ?? []).map((option) => (
          <FilterChip
            key={option}
            label={option}
            selected={picked.includes(option)}
            icon={picked.includes(option) ? "check" : undefined}
            onPress={() => toggle(option)}
          />
        ))}
      </Row>
    </Stack>
  );
}

/** A typed question: a line, a paragraph or a number. */
function TypedQuestion({ question, value, onChange, errorText, fieldRef }: QuestionProps) {
  return (
    <Input
      ref={fieldRef}
      label={question.label}
      helpText={question.help}
      value={typeof value === "string" ? value : ""}
      onChangeText={onChange}
      multiline={question.kind === "long_text"}
      keyboardType={question.kind === "number" ? "number-pad" : "default"}
      errorText={errorText}
      testID={`questionnaire-${question.key}`}
    />
  );
}

interface ContentProps {
  readonly leadId: string;
  readonly template: LeadQuestionnaireTemplate;
  readonly previous: LeadQuestionnaireResponse | null;
  readonly onClose: () => void;
}

/** Started from the last answers at each opening. */
function useAnswers({ template, previous }: ContentProps, open: boolean) {
  const [draft, setDraft] = useState<QuestionnaireDraft>(() =>
    questionnaireDraft(template, previous),
  );
  const [error, setError] = useState<{ text: string; key?: string | undefined } | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(questionnaireDraft(template, previous));
      setError(null);
    }
  }
  const answer = (key: string, value: AnswerDraft): void =>
    setDraft((prev) => ({ ...prev, [key]: value }));
  return { draft, answer, error, setError };
}

function useQuestionnaireForm(content: ContentProps, open: boolean) {
  const { leadId, template, onClose } = content;
  const toast = useToast();
  const add = useAddLeadActivity(leadId);
  const { draft, answer, error, setError } = useAnswers(content, open);
  const { fieldRef, focusField } = useFieldFocus<string>();
  const save = (): void => {
    if (add.isPending) return;
    const built = buildQuestionnaire(template, draft);
    if (!built.ok) {
      if (built.key) focusField(built.key);
      return setError({ text: built.error, key: built.key });
    }
    setError(null);
    add.mutate(built.body, {
      onSuccess: () => {
        toast.show({ title: "Questionnaire saved", tone: "success" });
        onClose();
      },
      onError: (failure) => setError({ text: failureWords(failure, "Could not save the answers") }),
    });
  };
  return { draft, answer, save, error, fieldRef, pending: add.isPending };
}

function Questions({
  questions,
  form,
}: {
  readonly questions: readonly QuestionnaireQuestion[];
  readonly form: ReturnType<typeof useQuestionnaireForm>;
}) {
  return (
    <Stack gap={4}>
      {questions.map((question) => {
        const Field =
          question.kind === "choice" || question.kind === "multi_choice"
            ? ChoiceQuestion
            : TypedQuestion;
        return (
          <Field
            key={question.key}
            question={question}
            value={form.draft[question.key]}
            onChange={(value) => form.answer(question.key, value)}
            errorText={form.error?.key === question.key ? form.error.text : undefined}
            fieldRef={form.fieldRef(question.key)}
          />
        );
      })}
    </Stack>
  );
}

export interface LeadQuestionnaireSheetProps extends ContentProps {
  readonly open: boolean;
}

/**
 * The questionnaire form (TW-11, D-234): the configured questions, started from the last answers when
 * there are any. Saving adds a `questionnaire` activity, so each round stays on the timeline.
 *
 *   <LeadQuestionnaireSheet open leadId={id} template={template} previous={latest} onClose={close} />
 */
export function LeadQuestionnaireSheet({ open, ...content }: LeadQuestionnaireSheetProps) {
  const form = useQuestionnaireForm(content, open);
  return (
    <Sheet
      open={open}
      onClose={content.onClose}
      title="Questionnaire"
      testID="questionnaire-sheet"
      footer={
        <>
          {/* Over the button, where it is read: the questions are many screens of a phone. */}
          {form.error && !form.error.key ? <Callout kind="danger" title={form.error.text} /> : null}
          <Button fullWidth loading={form.pending} onPress={form.save} testID="questionnaire-save">
            Save answers
          </Button>
        </>
      }
    >
      <Questions questions={content.template.questions} form={form} />
    </Sheet>
  );
}
