import { useStaffBookingMilestones, useTransitionBookingMilestone } from "@ampm/api-client";
import {
  clientAmount,
  type BookingMilestoneStaffView,
  type BookingMilestoneStatus,
} from "@ampm/core";
import { MoneyText, Row, Stack, StatusChip, type StepperStep } from "@ampm/ui";

import {
  formatPickedDay,
  milestoneStepStates,
  milestoneTypeLabel,
} from "../consultancy/consultancy.format";
import { staffMilestoneBadge } from "./consultancy-admin.format";
import { MilestoneContract, milestoneNexts } from "./milestone-contract";
import { MilestoneCreateForm } from "./milestone-create-form";
import { ProgressSteps } from "./progress-steps";
import { SectionPanel } from "./section-panel";
import { TransitionRow } from "./transition-row";
import { useFailureToast } from "./use-failure-toast";

const MILESTONE_NEXT: Record<BookingMilestoneStatus, readonly BookingMilestoneStatus[]> = {
  pending: ["done", "cancelled"],
  overdue: ["done", "cancelled"],
  done: [],
  cancelled: [],
};

function milestoneSteps(
  items: readonly BookingMilestoneStaffView[],
  enquiryId: string,
): StepperStep[] {
  const states = milestoneStepStates(items.map((milestone) => milestone.status));
  return items.map((milestone, index) => ({
    key: milestone.id,
    label: milestoneTypeLabel(milestone.milestoneType),
    detail: milestone.dueAt ? `Due ${formatPickedDay(milestone.dueAt)}` : undefined,
    state: states[index],
    content: <MilestoneStep milestone={milestone} enquiryId={enquiryId} />,
  }));
}

/**
 * The booking milestones down a line in the order they were added. Staff see every amount and move a
 * pending or overdue milestone to done (or cancelled); a `contract_signed` milestone takes its signed
 * contract first (D-132).
 */
export function MilestonesSection({ enquiryId }: { readonly enquiryId: string }) {
  const milestones = useStaffBookingMilestones(enquiryId);
  return (
    <SectionPanel
      title="Booking milestones"
      query={milestones}
      createLabel="New milestone"
      createForm={(done) => <MilestoneCreateForm enquiryId={enquiryId} onDone={done} />}
    >
      {({ items }) => (
        <ProgressSteps
          steps={milestoneSteps(items, enquiryId)}
          empty="No milestone yet. Add them once the hotel holds the dates."
          testID="milestones"
        />
      )}
    </SectionPanel>
  );
}

/** The milestone's status, whether its signed contract is attached, and (staff always see it) its amount. */
function MilestoneFacts({ milestone }: { readonly milestone: BookingMilestoneStaffView }) {
  const badge = staffMilestoneBadge[milestone.status];
  return (
    <Row gap={2} wrap align="center">
      <StatusChip label={badge.label} tone={badge.tone} size="sm" />
      {milestone.documentId ? <StatusChip label="Contract attached" tone="info" size="sm" /> : null}
      {milestone.amount ? (
        <MoneyText amount={clientAmount(milestone.amount.minor, milestone.amount.currency)} />
      ) : null}
    </Row>
  );
}

function MilestoneStep({
  milestone,
  enquiryId,
}: {
  readonly milestone: BookingMilestoneStaffView;
  readonly enquiryId: string;
}) {
  const fail = useFailureToast();
  const transition = useTransitionBookingMilestone(milestone.id, enquiryId);
  const nexts = milestoneNexts(milestone, MILESTONE_NEXT[milestone.status]);
  const move = (status: BookingMilestoneStatus): void =>
    transition.mutate({ status }, { onError: fail("Could not move the milestone") });
  return (
    <Stack gap={2.5}>
      <MilestoneFacts milestone={milestone} />
      <MilestoneContract milestone={milestone} enquiryId={enquiryId} />
      <TransitionRow
        nexts={nexts}
        hasForward={nexts.includes("done")}
        pending={transition.isPending}
        onMove={move}
      />
    </Stack>
  );
}
