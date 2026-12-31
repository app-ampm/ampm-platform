import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { useConfigurations, useUpdateConfiguration } from "@ampm/api-client";
import {
  leadQuestionnaireTemplate,
  type LeadQuestionnaireTemplate,
  type QuestionnaireQuestion,
} from "@ampm/core";
import { Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { ListSaveBar } from "./list-save-bar";
import { rowActions } from "./ordered-list";
import { QuestionSheet, type QuestionSheetTarget } from "./question-sheet";
import { QuestionnaireQuestionRow } from "./questionnaire-question-row";
import { nextTemplate, sameQuestions, upsertQuestion } from "./questionnaire.edit";
import { RowsLoading } from "./rows-loading";
import { useTellUnsaved, type WorkingListProps } from "./use-tell-unsaved";

const QUESTIONNAIRE_KEY = "crm.lead_questionnaire";

/** The saved template, read with the rest of the settings (Finance reads it too). */
export function useSavedTemplate(): {
  template: LeadQuestionnaireTemplate | null;
  loading: boolean;
} {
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

/**
 * What Sales asks a new lead (ALists, TW-93, D-237): the Super Admin adds, rewords, moves and
 * removes questions in a working copy, then saves them all together as the next version. Answers already
 * given keep the questions they were asked.
 *
 *   <QuestionnairePanel canEdit={canEdit} />
 */
export function QuestionnairePanel({ canEdit, onUnsaved }: WorkingListProps) {
  const { template, loading } = useSavedTemplate();
  const copy = useWorkingCopy(template);
  useTellUnsaved(copy.dirty, onUnsaved);
  const [target, setTarget] = useState<QuestionSheetTarget | null>(null);
  if (loading) return <RowsLoading testID="questionnaire-loading" />;
  if (!template) return <Text tone="muted">We couldn’t read the questions for a new lead.</Text>;
  return (
    <Panel title="What we ask a new lead" testID="questionnaire-panel">
      <Text className="text-md">
        In the first conversation, in this order. Answers already given keep their question.
      </Text>
      <View accessibilityRole="list" className="border-b border-subtle">
        {copy.questions.map((question, index) => (
          <QuestionnaireQuestionRow
            key={question.key}
            question={question}
            position={index + 1}
            actions={
              canEdit
                ? rowActions({
                    items: copy.questions,
                    setItems: copy.setQuestions,
                    index,
                    onEdit: () => setTarget({ question }),
                  })
                : undefined
            }
          />
        ))}
      </View>
      {canEdit ? (
        <ListSaveBar
          saveLabel="Save the questions"
          isChanged={copy.dirty}
          isSaving={copy.saving}
          onAdd={() => setTarget({ question: null })}
          onSave={copy.commit}
          onReset={copy.reset}
          addID="question-add"
          testID="questionnaire"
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
    </Panel>
  );
}
