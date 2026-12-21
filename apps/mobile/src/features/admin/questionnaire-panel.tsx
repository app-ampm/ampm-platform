import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { useConfigurations, useUpdateConfiguration } from "@ampm/api-client";
import {
  leadQuestionnaireTemplate,
  type LeadQuestionnaireTemplate,
  type QuestionnaireQuestion,
} from "@ampm/core";
import { Button, Row, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { QuestionSheet, type QuestionSheetTarget } from "./question-sheet";
import { QuestionnaireQuestionRow, type QuestionRowActions } from "./questionnaire-question-row";
import { moveQuestion, nextTemplate, sameQuestions, upsertQuestion } from "./questionnaire.edit";
import { RowsLoading } from "./rows-loading";

const QUESTIONNAIRE_KEY = "crm.lead_questionnaire";

/** The saved template, read with the rest of the settings (Finance reads it too). */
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
        onSuccess: () => toast.show({ title: "Questions saved", tone: "success" }),
        onError: () => toast.show({ title: "We couldn’t save the questions", tone: "danger" }),
      },
    );
  };
  const reset = (): void => setQuestions(template ? [...template.questions] : []);
  return { questions, setQuestions, dirty, commit, reset, saving: save.isPending };
}

type WorkingCopy = ReturnType<typeof useWorkingCopy>;

function rowActions(copy: WorkingCopy, index: number, onEdit: () => void): QuestionRowActions {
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

/** Adding a question, and saving what changed: nothing is kept until it is saved. */
function SaveBar({ copy, onAdd }: { readonly copy: WorkingCopy; readonly onAdd: () => void }) {
  return (
    <Row gap={2.5} wrap className="pt-1">
      <Button variant="secondary" size="sm" icon="plus" onPress={onAdd} testID="question-add">
        Add
      </Button>
      <Button
        variant="ink"
        size="sm"
        disabled={!copy.dirty}
        loading={copy.saving}
        onPress={copy.commit}
        testID="questionnaire-save"
      >
        Save the questions
      </Button>
      {copy.dirty ? (
        <Button variant="link" size="sm" onPress={copy.reset} testID="questionnaire-discard">
          Put them back as they were
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * What Sales asks a new lead (Admin-Lists, TW-93, D-237): the Super Admin adds, rewords, moves and
 * removes questions in a working copy, then saves them all together as the next version. Answers already
 * given keep the questions they were asked.
 *
 *   <QuestionnairePanel canEdit={canEdit} />
 */
export function QuestionnairePanel({ canEdit }: { readonly canEdit: boolean }) {
  const { template, loading } = useSavedTemplate();
  const copy = useWorkingCopy(template);
  const [target, setTarget] = useState<QuestionSheetTarget | null>(null);
  if (loading) return <RowsLoading testID="questionnaire-loading" />;
  if (!template) return <Text tone="muted">We couldn’t read the questions for a new lead.</Text>;
  return (
    <Panel title="What we ask a new lead" testID="questionnaire-panel">
      <Text tone="muted">
        In the first conversation, in this order. Answers already given keep their question.
      </Text>
      <View accessibilityRole="list">
        {copy.questions.map((question, index) => (
          <QuestionnaireQuestionRow
            key={question.key}
            question={question}
            position={index + 1}
            actions={canEdit ? rowActions(copy, index, () => setTarget({ question })) : undefined}
          />
        ))}
      </View>
      {canEdit ? <SaveBar copy={copy} onAdd={() => setTarget({ question: null })} /> : null}
      <QuestionSheet
        target={target}
        takenKeys={copy.questions.map((question) => question.key)}
        onDone={(question) => {
          copy.setQuestions(upsertQuestion(copy.questions, question));
          setTarget(null);
        }}
        onClose={() => setTarget(null)}
      />
    </Panel>
  );
}
