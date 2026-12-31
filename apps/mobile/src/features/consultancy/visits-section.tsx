import { useSiteVisits, useUpdateSiteVisitFeedback } from "@ampm/api-client";
import { canReviewVisit, type SiteVisitClientView } from "@ampm/core";
import { Button, FormArea, Input, SectionError, StatusChip, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useRefusalWords } from "@/features/own-weddings/use-refusal-words";
import { useKeptText } from "@/lib/kept-state";

import { formatPickedDay, visitBadge } from "./consultancy.format";

export interface VisitsSectionProps {
  readonly enquiryId: string;
  /** The enquiry can be read, not changed: what they thought of a visit is shown, not asked. */
  readonly isReadOnly?: boolean | undefined;
}

/** The visits to the hotel: the day, whether it stands, and, once they have been, what they thought. */
export function VisitsSection({ enquiryId, isReadOnly = false }: VisitsSectionProps) {
  const visits = useSiteVisits(enquiryId);
  if (visits.isPending) return null;
  if (visits.isError)
    return (
      <SectionError
        title="We couldn’t load your visits"
        error={visits.error}
        onRetry={() => void visits.refetch()}
      />
    );
  return visits.data.items.map((visit) => (
    <VisitCard key={visit.id} visit={visit} enquiryId={enquiryId} isReadOnly={isReadOnly} />
  ));
}

interface VisitProps {
  readonly visit: SiteVisitClientView;
  readonly enquiryId: string;
}

/** What the client thought of a visit: the text in hand, and its save, whose result a toast says. */
function useVisitFeedback({ visit, enquiryId }: VisitProps) {
  const toast = useToast();
  const refusalWords = useRefusalWords();
  const feedback = useUpdateSiteVisitFeedback(visit.id, enquiryId);
  const [text, setText] = useKeptText(`visit-${visit.id}`, visit.clientFeedback ?? "");
  const save = (): void =>
    feedback.mutate(
      { clientFeedback: text.trim().length > 0 ? text : null },
      {
        onError: (error) =>
          toast.show({
            title: refusalWords(error, "We couldn’t save that. Try again."),
            tone: "danger",
          }),
        onSuccess: () => toast.show({ title: "Saved. We’ve got it.", tone: "success" }),
      },
    );
  return { text, setText, save, isSaving: feedback.isPending };
}

/** What a visit's card says where it asks nothing. */
function visitWords({ status, clientFeedback }: SiteVisitClientView, hasBeen: boolean): string {
  if (status === "cancelled")
    return "This visit isn’t happening. Tell AMPM if you’d like another day.";
  if (!hasBeen) return "Once you’ve been, tell us here what you thought of it.";
  return clientFeedback ? `You told us: ${clientFeedback}` : "You’ve been to see it.";
}

function VisitCard({
  visit,
  enquiryId,
  isReadOnly,
}: VisitProps & Required<Pick<VisitsSectionProps, "isReadOnly">>) {
  const badge = visitBadge[visit.status];
  const hasBeen = canReviewVisit(visit, new Date());
  return (
    <Panel
      title={`Your visit, ${formatPickedDay(visit.scheduledAt)}`}
      trailing={<StatusChip label={badge.label} tone={badge.tone} />}
      testID={`visit-${visit.id}`}
    >
      {hasBeen && !isReadOnly ? (
        <VisitFeedback visit={visit} enquiryId={enquiryId} />
      ) : (
        <Text tone="muted">{visitWords(visit, hasBeen)}</Text>
      )}
    </Panel>
  );
}

/** What the client thought of the visit, asked once they have been. */
function VisitFeedback(props: VisitProps) {
  const { text, setText, save, isSaving } = useVisitFeedback(props);
  return (
    <FormArea gap={3.5}>
      <Input
        label="What did you think of it?"
        value={text}
        onChangeText={setText}
        placeholder="e.g. We loved the lawn"
        multiline
      />
      <Button variant="secondary" size="sm" loading={isSaving} onPress={save} testID="visit-save">
        Save
      </Button>
    </FormArea>
  );
}
