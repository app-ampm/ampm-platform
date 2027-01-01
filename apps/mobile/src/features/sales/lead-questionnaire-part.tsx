import { useState } from "react";

import { useLeadActivities, useLeadQuestionnaire } from "@ampm/api-client";
import { formatMoment, type LeadQuestionnaireTemplate, type LeadView } from "@ampm/core";
import { Button, Section, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";

import {
  answerText,
  latestQuestionnaire,
  type SavedQuestionnaire,
} from "./lead-questionnaire.form";
import { LeadQuestionnaireSheet } from "./lead-questionnaire-sheet";
import { isOpenLead } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";

const TITLE = "What they told us";

/** "Answered 12 Dec 2026, 16:10. One earlier round is under What’s happened." */
function answeredLine(saved: SavedQuestionnaire): string {
  const answered = `Answered ${formatMoment(saved.activity.occurredAt)}.`;
  if (saved.earlier === 0) return answered;
  const rounds =
    saved.earlier === 1 ? "One earlier round is" : `${saved.earlier} earlier rounds are`;
  return `${answered} ${rounds} under What’s happened.`;
}

/** The latest answers, each beside the question as it was asked. */
function SavedAnswers({ saved }: { readonly saved: SavedQuestionnaire }) {
  return (
    <Stack gap={2} testID="questionnaire-answers">
      <FactRows
        items={saved.response.answers.map((item) => ({
          key: item.key,
          label: item.label,
          value: answerText(item.answer),
        }))}
      />
      <Text tone="muted" className="text-sm">
        {answeredLine(saved)}
      </Text>
    </Stack>
  );
}

/** Opens the questions, to fill in or to update. */
function OpenButton({
  hasAnswers,
  onPress,
}: {
  readonly hasAnswers: boolean;
  readonly onPress: () => void;
}) {
  return (
    <Button
      variant="link"
      size="sm"
      onPress={onPress}
      accessibilityLabel={hasAnswers ? "Update the answers" : "Fill in the questionnaire"}
      testID="questionnaire-open"
    >
      {hasAnswers ? "Update" : "Fill in"}
    </Button>
  );
}

interface QuestionnaireAnswersProps {
  readonly lead: LeadView;
  readonly template: LeadQuestionnaireTemplate;
  readonly saved: SavedQuestionnaire | null;
}

function QuestionnaireAnswers({ lead, template, saved }: QuestionnaireAnswersProps) {
  const [open, setOpen] = useState(false);
  const canEdit = useCanUpdateLead() && isOpenLead(lead.status);
  return (
    <>
      <Section
        title={TITLE}
        trailing={
          canEdit ? (
            <OpenButton hasAnswers={saved !== null} onPress={() => setOpen(true)} />
          ) : undefined
        }
        testID="lead-questionnaire"
      >
        {saved ? (
          <SavedAnswers saved={saved} />
        ) : (
          <Text tone="muted" className="text-md" testID="questionnaire-empty">
            {canEdit
              ? "Nothing yet. Ask the questions on the first call and keep the answers here."
              : "Nothing yet."}
          </Text>
        )}
      </Section>
      <LeadQuestionnaireSheet
        open={open}
        onClose={() => setOpen(false)}
        leadId={lead.id}
        template={template}
        previous={saved?.response ?? null}
      />
    </>
  );
}

/**
 * The answers to the lead questionnaire (TW-11, D-234), and for Sales on an open lead the form to fill
 * them in or update them. A closed or joined lead reads its answers only.
 *
 *   <LeadQuestionnairePart lead={lead} />
 */
export function LeadQuestionnairePart({ lead }: { readonly lead: LeadView }) {
  const activities = useLeadActivities(lead.id);
  const template = useLeadQuestionnaire();
  if (activities.isPending || template.isPending) {
    return <Skeleton className="h-40 w-full rounded-md" testID="questionnaire-loading" />;
  }
  if (activities.isError || template.isError) {
    const retry = (): void => {
      void activities.refetch();
      void template.refetch();
    };
    return (
      <SectionError title={TITLE} error={activities.error ?? template.error} onRetry={retry} />
    );
  }
  const saved = latestQuestionnaire(activities.data.items);
  return <QuestionnaireAnswers lead={lead} template={template.data} saved={saved} />;
}
