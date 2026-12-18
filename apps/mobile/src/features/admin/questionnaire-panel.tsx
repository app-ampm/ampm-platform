import { useEffect, useMemo, useState } from "react";

import { useConfigurations, useUpdateConfiguration } from "@ampm/api-client";
import {
  isAppError,
  leadQuestionnaireTemplate,
  type LeadQuestionnaireTemplate,
  type QuestionnaireQuestion,
} from "@ampm/core";
import { Button, Card, Divider, Row, Skeleton, Stack, Text, useToast } from "@ampm/ui";

import { QuestionSheet, type QuestionSheetTarget } from "./question-sheet";
import { QuestionnaireQuestionRow, type QuestionRowActions } from "./questionnaire-question-row";
import { moveQuestion, nextTemplate, sameQuestions, upsertQuestion } from "./questionnaire.edit";

const QUESTIONNAIRE_KEY = "crm.lead_questionnaire";

/** The saved template, read from the configuration inventory (Finance reads it too). */
function useSavedTemplate(): { template: LeadQuestionnaireTemplate | null; loading: boolean } {
  const entries = useConfigurations();
  const template = useMemo(() => {
    const entry = entries.data?.find((each) => each.key === QUESTIONNAIRE_KEY);
    const parsed = leadQuestionnaireTemplate.safeParse(entry?.value);
    return parsed.success ? parsed.data : null;
  }, [entries.data]);
  return { template, loading: entries.isPending };
}

/** The working copy, reset to the saved template whenever a new version arrives. */
function useWorkingCopy(template: LeadQuestionnaireTemplate | null) {
  const toast = useToast();
  const save = useUpdateConfiguration();
  const [questions, setQuestions] = useState<QuestionnaireQuestion[]>([]);
  useEffect(() => setQuestions(template ? [...template.questions] : []), [template]);
  const dirty = template !== null && !sameQuestions(template.questions, questions);
  const commit = (): void => {
    if (!template || save.isPending) return;
    save.mutate(
      { key: QUESTIONNAIRE_KEY, value: nextTemplate(template, questions) },
      {
        onSuccess: () =>
          toast.show({
            title: `Questionnaire saved as version ${template.version + 1}`,
            tone: "success",
          }),
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "Could not save",
            tone: "danger",
          }),
      },
    );
  };
  const reset = (): void => setQuestions(template ? [...template.questions] : []);
  return { questions, setQuestions, dirty, commit, reset, saving: save.isPending };
}

function rowActions(
  copy: ReturnType<typeof useWorkingCopy>,
  index: number,
  onEdit: () => void,
): QuestionRowActions {
  const { questions, setQuestions } = copy;
  return {
    onEdit,
    onUp: index > 0 ? () => setQuestions(moveQuestion(questions, index, -1)) : undefined,
    onDown:
      index < questions.length - 1
        ? () => setQuestions(moveQuestion(questions, index, 1))
        : undefined,
    onRemove:
      questions.length > 1
        ? () => setQuestions(questions.filter((_, at) => at !== index))
        : undefined,
  };
}

interface SaveBarProps {
  readonly copy: ReturnType<typeof useWorkingCopy>;
  readonly version: number;
  readonly onAdd: () => void;
}

function SaveBar({ copy, version, onAdd }: SaveBarProps) {
  return (
    <Row gap={2} wrap justify="end">
      <Button variant="secondary" size="sm" icon="plus" onPress={onAdd} testID="question-add">
        Add question
      </Button>
      {copy.dirty ? (
        <Button variant="ghost" size="sm" onPress={copy.reset} testID="questionnaire-discard">
          Discard changes
        </Button>
      ) : null}
      <Button
        size="sm"
        disabled={!copy.dirty}
        loading={copy.saving}
        onPress={copy.commit}
        testID="questionnaire-save"
      >
        {`Save as version ${version + 1}`}
      </Button>
    </Row>
  );
}

interface QuestionListProps {
  readonly copy: ReturnType<typeof useWorkingCopy>;
  readonly canEdit: boolean;
  readonly onEdit: (question: QuestionnaireQuestion) => void;
}

function QuestionList({ copy, canEdit, onEdit }: QuestionListProps) {
  return (
    <Card padding="sm">
      {copy.questions.map((question, index) => (
        <Stack key={question.key}>
          {index > 0 ? <Divider /> : null}
          <QuestionnaireQuestionRow
            question={question}
            position={index + 1}
            actions={canEdit ? rowActions(copy, index, () => onEdit(question)) : undefined}
          />
        </Stack>
      ))}
    </Card>
  );
}

/**
 * The lead questionnaire Sales ask in a consultation (TW-93, D-237): the Super Admin reorders, adds,
 * edits and removes questions in a working copy, then saves it as the next version. Leads already
 * answered keep the questions they were asked.
 */
export function QuestionnairePanel({ canEdit }: { readonly canEdit: boolean }) {
  const { template, loading } = useSavedTemplate();
  const copy = useWorkingCopy(template);
  const [target, setTarget] = useState<QuestionSheetTarget | null>(null);
  if (loading) return <Skeleton className="h-40 w-full" testID="questionnaire-loading" />;
  if (!template) return <Text tone="muted">The questionnaire could not be read.</Text>;
  return (
    <Stack gap={3} testID="questionnaire-panel">
      <Text tone="muted">
        {`Version ${template.version} · ${copy.questions.length} questions. Answers already given keep their wording.`}
      </Text>
      <QuestionList copy={copy} canEdit={canEdit} onEdit={(question) => setTarget({ question })} />
      {canEdit ? (
        <SaveBar
          copy={copy}
          version={template.version}
          onAdd={() => setTarget({ question: null })}
        />
      ) : null}
      <QuestionSheet
        target={target}
        takenKeys={copy.questions.map((question) => question.key)}
        onDone={(question) => {
          copy.setQuestions(upsertQuestion(copy.questions, question));
          setTarget(null);
        }}
        onClose={() => setTarget(null)}
      />
    </Stack>
  );
}
