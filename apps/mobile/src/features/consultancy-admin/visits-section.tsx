import { useStaffSiteVisits, useTransitionSiteVisit } from "@ampm/api-client";
import type { SiteVisitStaffView, SiteVisitStatus } from "@ampm/core";
import { InternalPanel, Stack, StatusChip, Text, type StepperStep } from "@ampm/ui";

import { formatPickedDay } from "../consultancy/consultancy.format";
import { staffVisitBadge, visitStepState } from "./consultancy-admin.format";
import { ProgressSteps } from "./progress-steps";
import { SectionPanel } from "./section-panel";
import { TransitionRow } from "./transition-row";
import { useFailureToast } from "./use-failure-toast";
import { VisitCreateForm } from "./visit-create-form";

const VISIT_NEXT: Record<SiteVisitStatus, readonly SiteVisitStatus[]> = {
  proposed: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

const byScheduledAt = (a: SiteVisitStaffView, b: SiteVisitStaffView): number =>
  Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt);

/**
 * The site visits down a line, oldest first: a completed visit done, a proposed or confirmed one under
 * way, a cancelled one off the line. Staff read who came and how it went, and move the status.
 */
export function VisitsSection({ enquiryId }: { readonly enquiryId: string }) {
  const visits = useStaffSiteVisits(enquiryId);
  return (
    <SectionPanel
      title="Site visits"
      query={visits}
      createLabel="New site visit"
      createForm={(done) => <VisitCreateForm enquiryId={enquiryId} onDone={done} />}
    >
      {({ items }) => (
        <ProgressSteps
          steps={[...items].sort(byScheduledAt).map((visit): StepperStep => ({
            key: visit.id,
            label: formatPickedDay(visit.scheduledAt),
            state: visitStepState[visit.status],
            content: <VisitStep visit={visit} enquiryId={enquiryId} />,
          }))}
          empty="No site visit yet. Schedule one when the client wants to see the hotel."
          testID="site-visits"
        />
      )}
    </SectionPanel>
  );
}

function VisitStep({
  visit,
  enquiryId,
}: {
  readonly visit: SiteVisitStaffView;
  readonly enquiryId: string;
}) {
  const fail = useFailureToast();
  const transition = useTransitionSiteVisit(visit.id, enquiryId);
  const badge = staffVisitBadge[visit.status];
  const move = (status: SiteVisitStatus): void =>
    transition.mutate({ status }, { onError: fail("Could not move the visit") });
  return (
    <Stack gap={2.5}>
      <StatusChip label={badge.label} tone={badge.tone} size="sm" />
      {visit.clientFeedback ? <Text>{`Client: ${visit.clientFeedback}`}</Text> : null}
      <VisitInternalNotes visit={visit} />
      <TransitionRow
        nexts={VISIT_NEXT[visit.status]}
        pending={transition.isPending}
        onMove={move}
      />
    </Stack>
  );
}

/** Who came and how it went, which a client never sees: so in the internal panel. */
function VisitInternalNotes({ visit }: { readonly visit: SiteVisitStaffView }) {
  if (!visit.attendeesText && !visit.outcomeInternal) return null;
  return (
    <InternalPanel>
      {visit.attendeesText ? <Text>{`Attendees: ${visit.attendeesText}`}</Text> : null}
      {visit.outcomeInternal ? <Text>{`Outcome: ${visit.outcomeInternal}`}</Text> : null}
    </InternalPanel>
  );
}
