import { useState } from "react";

import { useAddLeadActivity } from "@ampm/api-client";
import {
  isAppError,
  type LeadQuestionnaireResponse,
  type LeadQuestionnaireTemplate,
  type QuestionnaireQuestion,
} from "@ampm/core";
import { Button, Callout, FilterChip, Input, Row, Sheet, Stack, Text, useToast } from "@ampm/ui";

import {
  buildQuestionnaire,
  questionnaireDraft,
  type AnswerDraft,
  type QuestionnaireDraft,
} from "./lead-questionnaire.form";

interface QuestionProps {
  readonly question: QuestionnaireQuestion;
  readonly value: AnswerDraft | undefined;
  readonly onChange: (value: AnswerDraft) => void;
  readonly errorText: string | undefined;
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
function TypedQuestion({ question, value, onChange, errorText }: QuestionProps) {
  return (
    <Input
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

function useQuestionnaireForm(
  leadId: string,
  template: LeadQuestionnaireTemplate,
  previous: LeadQuestionnaireResponse | null,
  onClose: () => void,
) {
  const toast = useToast();
  const add = useAddLeadActivity(leadId);
  const [draft, setDraft] = useState<QuestionnaireDraft>(() =>
    questionnaireDraft(template, previous),
  );
  const [error, setError] = useState<{ text: string; key?: string | undefined } | null>(null);
  const answer = (key: string, value: AnswerDraft): void =>
    setDraft((prev) => ({ ...prev, [key]: value }));
  const save = (): void => {
    if (add.isPending) return;
    const built = buildQuestionnaire(template, draft);
    if (!built.ok) return setError({ text: built.error, key: built.key });
    setError(null);
    add.mutate(built.body, {
      onSuccess: () => {
        toast.show({ title: "Questionnaire saved", tone: "success" });
        onClose();
      },
      onError: (failure) =>
        setError({ text: isAppError(failure) ? failure.message : "Could not save the answers" }),
    });
  };
  return { draft, answer, save, error, pending: add.isPending };
}

interface ContentProps {
  readonly leadId: string;
  readonly template: LeadQuestionnaireTemplate;
  readonly previous: LeadQuestionnaireResponse | null;
  readonly onClose: () => void;
}

function QuestionnaireContent({ leadId, template, previous, onClose }: ContentProps) {
  const form = useQuestionnaireForm(leadId, template, previous, onClose);
  return (
    <Stack gap={4}>
      {template.questions.map((question) => {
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
          />
        );
      })}
      {form.error && !form.error.key ? <Callout kind="danger" title={form.error.text} /> : null}
      <Button fullWidth loading={form.pending} onPress={form.save} testID="questionnaire-save">
        Save answers
      </Button>
    </Stack>
  );
}

export interface LeadQuestionnaireSheetProps extends Omit<ContentProps, "onClose"> {
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * The questionnaire form (TW-11, D-234): the configured questions, started from the last answers when
 * there are any. Saving adds a `questionnaire` activity, so each round stays on the timeline.
 *
 *   <LeadQuestionnaireSheet open leadId={id} template={template} previous={latest} onClose={close} />
 */
export function LeadQuestionnaireSheet({ open, onClose, ...content }: LeadQuestionnaireSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Questionnaire"
      size="full"
      testID="questionnaire-sheet"
    >
      {open ? <QuestionnaireContent {...content} onClose={onClose} /> : null}
    </Sheet>
  );
}
