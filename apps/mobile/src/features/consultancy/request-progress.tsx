import { useState } from "react";

import { useBookingMilestones, useSiteVisits, useUpdateSiteVisitFeedback } from "@ampm/api-client";
import {
  clientAmount,
  type BookingMilestoneClientView,
  type SiteVisitClientView,
} from "@ampm/core";
import {
  Button,
  Input,
  MoneyText,
  Row,
  Stack,
  StatusChip,
  Stepper,
  useToast,
  type StepperStep,
} from "@ampm/ui";

import {
  formatPickedDay,
  milestoneBadge,
  milestoneStepStates,
  milestoneTypeLabel,
  visitBadge,
} from "./consultancy.format";
import { EnquirySection } from "./enquiry-section";
import { SectionError } from "./section-error";

/** The visits to the hotel: the day, whether it stands, and what the client thought of it. */
export function VisitsSection({ enquiryId }: { readonly enquiryId: string }) {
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
    <VisitCard key={visit.id} visit={visit} enquiryId={enquiryId} />
  ));
}

interface VisitProps {
  readonly visit: SiteVisitClientView;
  readonly enquiryId: string;
}

/** What the client thought of a visit: the text in hand, and its save, whose result a toast says. */
function useVisitFeedback({ visit, enquiryId }: VisitProps) {
  const toast = useToast();
  const feedback = useUpdateSiteVisitFeedback(visit.id, enquiryId);
  const [text, setText] = useState(visit.clientFeedback ?? "");
  const save = (): void =>
    feedback.mutate(
      { clientFeedback: text.trim().length > 0 ? text : null },
      {
        onError: () => toast.show({ title: "We couldn’t save that. Try again.", tone: "danger" }),
        onSuccess: () => toast.show({ title: "Saved. We’ve got it.", tone: "success" }),
      },
    );
  return { text, setText, save, isSaving: feedback.isPending };
}

function VisitCard({ visit, enquiryId }: VisitProps) {
  const { text, setText, save, isSaving } = useVisitFeedback({ visit, enquiryId });
  const badge = visitBadge[visit.status];
  return (
    <EnquirySection
      title={`Your visit, ${formatPickedDay(visit.scheduledAt)}`}
      trailing={<StatusChip label={badge.label} tone={badge.tone} />}
      testID={`visit-${visit.id}`}
    >
      <Stack gap={3.5}>
        <Input
          label="What did you think of it?"
          value={text}
          onChangeText={setText}
          placeholder="We loved the lawn"
          multiline
        />
        <Button variant="secondary" size="sm" loading={isSaving} onPress={save} testID="visit-save">
          Save
        </Button>
      </Stack>
    </EnquirySection>
  );
}

/** A milestone's status word and, where W-14 shows it, its client amount, under the step's label. */
function MilestoneMeta({ milestone }: { readonly milestone: BookingMilestoneClientView }) {
  const badge = milestoneBadge[milestone.status];
  return (
    <Row gap={3} wrap>
      <StatusChip label={badge.label} tone={badge.tone} />
      {milestone.amount ? (
        <MoneyText amount={clientAmount(milestone.amount.minor, milestone.amount.currency)} />
      ) : null}
    </Row>
  );
}

/**
 * The milestones as vertical steps in the API's order, each with its own state: they need not finish
 * in order, and an overdue one needs the client's attention whatever comes before it.
 */
function milestoneSteps(milestones: readonly BookingMilestoneClientView[]): StepperStep[] {
  const states = milestoneStepStates(milestones.map((milestone) => milestone.status));
  return milestones.map((milestone, index) => ({
    key: milestone.id,
    label: milestoneTypeLabel(milestone.milestoneType),
    detail: milestone.dueAt ? `By ${formatPickedDay(milestone.dueAt)}` : undefined,
    state: states[index],
    content: <MilestoneMeta milestone={milestone} />,
  }));
}

/**
 * The steps of the booking, for the client to follow: the contract, the payments and the rest, each with
 * its day (and its amount only where W-14 is on).
 */
export function MilestonesSection({ enquiryId }: { readonly enquiryId: string }) {
  const milestones = useBookingMilestones(enquiryId);
  if (milestones.isPending) return null;
  if (milestones.isError)
    return (
      <SectionError
        title="We couldn’t load the booking’s steps"
        error={milestones.error}
        onRetry={() => void milestones.refetch()}
      />
    );
  if (milestones.data.items.length === 0) return null;
  return (
    <EnquirySection title="Your booking, step by step">
      <Stepper
        orientation="vertical"
        current={-1}
        steps={milestoneSteps(milestones.data.items)}
        testID="booking-milestones"
      />
    </EnquirySection>
  );
}
