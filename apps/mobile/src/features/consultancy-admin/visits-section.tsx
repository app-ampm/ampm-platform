import { useStaffSiteVisits, useTransitionSiteVisit } from "@ampm/api-client";
import type { SiteVisitStaffView, SiteVisitStatus } from "@ampm/core";
import { InternalPanel, Stack, Text, type StepperStep } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { formatPickedDay } from "../consultancy/consultancy.format";
import { staffVisitBadge, visitStepState } from "./consultancy-admin.format";
import { EditRecord } from "./edit-record";
import { ProgressSteps } from "./progress-steps";
import { SectionPanel } from "./section-panel";
import { TransitionRow } from "./transition-row";
import { useFailureToast } from "./use-failure-toast";
import { useRecordAccess } from "./use-record-access";
import { VisitCreateForm } from "./visit-create-form";
import { VisitEditForm } from "./visit-edit-form";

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
  const { canCreate, canUpdate } = useRecordAccess("consultancy.site_visits");
  return (
    <SectionPanel
      title="Site visits"
      query={visits}
      createLabel="New site visit"
      canCreate={canCreate}
      createForm={(done) => <VisitCreateForm enquiryId={enquiryId} onDone={done} />}
    >
      {({ items }) => (
        <ProgressSteps
          steps={[...items].sort(byScheduledAt).map((visit): StepperStep => ({
            key: visit.id,
            label: formatPickedDay(visit.scheduledAt),
            state: visitStepState[visit.status],
            content: <VisitStep visit={visit} enquiryId={enquiryId} canUpdate={canUpdate} />,
          }))}
          empty={
            canCreate
              ? "No site visit yet. Schedule one when the client wants to see the hotel."
              : "No site visit yet."
          }
          testID="site-visits"
        />
      )}
    </SectionPanel>
  );
}

interface VisitStepProps {
  readonly visit: SiteVisitStaffView;
  readonly enquiryId: string;
  readonly canUpdate: boolean;
}

function VisitStep({ visit, enquiryId, canUpdate }: VisitStepProps) {
  const fail = useFailureToast();
  const transition = useTransitionSiteVisit(visit.id, enquiryId);
  const badge = staffVisitBadge[visit.status];
  const name = `the visit on ${formatPickedDay(visit.scheduledAt)}`;
  const move = (status: SiteVisitStatus): void =>
    transition.mutate({ status }, { onError: fail("Could not move the visit") });
  return (
    <Stack gap={2.5}>
      <StatusMark label={badge.label} tone={badge.tone} />
      {visit.clientFeedback ? <Text>{`Client: ${visit.clientFeedback}`}</Text> : null}
      <VisitInternalNotes visit={visit} />
      {canUpdate ? (
        <TransitionRow
          of={name}
          nexts={VISIT_NEXT[visit.status]}
          pending={transition.isPending}
          onMove={move}
        >
          <EditRecord of={name} title="Edit the visit" testID="visit-edit">
            {(done) => <VisitEditForm visit={visit} enquiryId={enquiryId} onDone={done} />}
          </EditRecord>
        </TransitionRow>
      ) : null}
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
