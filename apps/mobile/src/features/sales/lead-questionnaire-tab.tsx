import { useState } from "react";

import { useLeadActivities, useLeadQuestionnaire } from "@ampm/api-client";
import type { LeadQuestionnaireTemplate, LeadView } from "@ampm/core";
import { Button, Card, EmptyState, QueryErrorState, Skeleton, Stack, Text } from "@ampm/ui";

import {
  answerText,
  latestQuestionnaire,
  type SavedQuestionnaire,
} from "./lead-questionnaire.form";
import { LeadQuestionnaireSheet } from "./lead-questionnaire-sheet";
import { formatMoment, isOpenLead } from "./sales.format";
import { useCanUpdateLead } from "./use-can-update-lead";

/** "Answered 12 Dec 2026, 4:10 pm · 1 earlier round on the timeline". */
function answeredLine(saved: SavedQuestionnaire): string {
  const earlier =
    saved.earlier === 0
      ? ""
      : ` · ${saved.earlier} earlier ${saved.earlier === 1 ? "round" : "rounds"} on the timeline`;
  return `Answered ${formatMoment(saved.activity.occurredAt)}${earlier}`;
}

/** The latest answers, each under the question as it was asked. */
function SavedAnswers({ saved }: { readonly saved: SavedQuestionnaire }) {
  return (
    <Stack gap={4} testID="questionnaire-answers">
      <Text variant="bodySmall" tone="muted">
        {answeredLine(saved)}
      </Text>
      {saved.response.answers.map((item) => (
        <Stack key={item.key} gap={1}>
          <Text variant="label" tone="muted">
            {item.label}
          </Text>
          <Text variant="body">{answerText(item.answer)}</Text>
        </Stack>
      ))}
    </Stack>
  );
}

interface FilledProps {
  readonly lead: LeadView;
  readonly template: LeadQuestionnaireTemplate;
  readonly saved: SavedQuestionnaire | null;
}

function QuestionnaireCard({ lead, template, saved }: FilledProps) {
  const [open, setOpen] = useState(false);
  const canEdit = useCanUpdateLead() && isOpenLead(lead.status);
  const action = saved ? "Update answers" : "Fill in the questionnaire";
  return (
    <Card className="md:p-6" testID="lead-questionnaire">
      <Stack gap={4}>
        <Text variant="subheading">Questionnaire</Text>
        {saved ? (
          <SavedAnswers saved={saved} />
        ) : (
          <EmptyState
            icon="clipboard"
            title="Not answered yet"
            description="Ask these questions on the consultation call and keep the answers here."
            testID="questionnaire-empty"
          />
        )}
        {canEdit ? (
          <Button
            variant="secondary"
            icon="edit"
            onPress={() => setOpen(true)}
            testID="questionnaire-open"
          >
            {action}
          </Button>
        ) : null}
      </Stack>
      <LeadQuestionnaireSheet
        open={open}
        onClose={() => setOpen(false)}
        leadId={lead.id}
        template={template}
        previous={saved?.response ?? null}
      />
    </Card>
  );
}

/**
 * A lead's Questionnaire tab (TW-11, D-234): the latest answers, and for Sales on an open lead the form
 * to fill them in or update them. A closed or converted lead reads its answers only.
 *
 *   <LeadQuestionnaireTab lead={lead} />
 */
export function LeadQuestionnaireTab({ lead }: { readonly lead: LeadView }) {
  const activities = useLeadActivities(lead.id);
  const template = useLeadQuestionnaire();
  if (activities.isPending || template.isPending) {
    return <Skeleton className="h-72 w-full" testID="questionnaire-loading" />;
  }
  if (activities.isError || template.isError) {
    const error = activities.error ?? template.error;
    const retry = (): void => {
      void activities.refetch();
      void template.refetch();
    };
    return <QueryErrorState error={error} onRetry={retry} />;
  }
  const saved = latestQuestionnaire(activities.data.items);
  return <QuestionnaireCard lead={lead} template={template.data} saved={saved} />;
}
