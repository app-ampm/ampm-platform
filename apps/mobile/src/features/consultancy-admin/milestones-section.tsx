import { useStaffBookingMilestones, useTransitionBookingMilestone } from "@ampm/api-client";
import {
  clientAmount,
  type BookingMilestoneStaffView,
  type BookingMilestoneStatus,
} from "@ampm/core";
import { MoneyText, Row, Stack, type StepperStep } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import {
  formatPickedDay,
  milestoneStepStates,
  milestoneTypeLabel,
} from "../consultancy/consultancy.format";
import { staffMilestoneBadge } from "./consultancy-admin.format";
import { EditRecord } from "./edit-record";
import { MilestoneContract, milestoneNexts } from "./milestone-contract";
import { MilestoneCreateForm } from "./milestone-create-form";
import { MilestoneEditForm } from "./milestone-edit-form";
import { ProgressSteps } from "./progress-steps";
import { SectionPanel } from "./section-panel";
import { TransitionRow } from "./transition-row";
import { useFailureToast } from "./use-failure-toast";
import { useRecordAccess } from "./use-record-access";

const MILESTONE_NEXT: Record<BookingMilestoneStatus, readonly BookingMilestoneStatus[]> = {
  pending: ["done", "cancelled"],
  overdue: ["done", "cancelled"],
  done: [],
  cancelled: [],
};

function milestoneSteps(
  items: readonly BookingMilestoneStaffView[],
  enquiryId: string,
  canUpdate: boolean,
): StepperStep[] {
  const states = milestoneStepStates(items.map((milestone) => milestone.status));
  return items.map((milestone, index) => ({
    key: milestone.id,
    label: milestoneTypeLabel(milestone.milestoneType),
    detail: milestone.dueAt ? `Due ${formatPickedDay(milestone.dueAt)}` : undefined,
    state: states[index],
    content: <MilestoneStep milestone={milestone} enquiryId={enquiryId} canUpdate={canUpdate} />,
  }));
}

/**
 * The booking milestones down a line in the order they were added. Staff see every amount and move a
 * pending or overdue milestone to done (or cancelled); a `contract_signed` milestone takes its signed
 * contract first (D-132).
 */
export function MilestonesSection({ enquiryId }: { readonly enquiryId: string }) {
  const milestones = useStaffBookingMilestones(enquiryId);
  const { canCreate, canUpdate } = useRecordAccess("consultancy.booking_milestones");
  return (
    <SectionPanel
      title="Booking milestones"
      query={milestones}
      createLabel="New milestone"
      canCreate={canCreate}
      createForm={(done) => <MilestoneCreateForm enquiryId={enquiryId} onDone={done} />}
    >
      {({ items }) => (
        <ProgressSteps
          steps={milestoneSteps(items, enquiryId, canUpdate)}
          empty={
            canCreate
              ? "No milestone yet. Add them once the hotel holds the dates."
              : "No milestone yet. The hotel team adds them once the hotel holds the dates."
          }
          testID="milestones"
        />
      )}
    </SectionPanel>
  );
}

/** The milestone's status, whether its signed contract is attached, and (staff always see it) its amount. */
function MilestoneFacts({ milestone }: { readonly milestone: BookingMilestoneStaffView }) {
  const badge = staffMilestoneBadge[milestone.status];
  const hasContract = milestone.documentId !== null || milestone.contractId !== null;
  return (
    <Row gap={2} wrap align="center">
      <StatusMark label={badge.label} tone={badge.tone} />
      {hasContract ? <StatusMark label="Contract attached" /> : null}
      {milestone.amount ? (
        <MoneyText amount={clientAmount(milestone.amount.minor, milestone.amount.currency)} />
      ) : null}
    </Row>
  );
}

interface MilestoneStepProps {
  readonly milestone: BookingMilestoneStaffView;
  readonly enquiryId: string;
  readonly canUpdate: boolean;
}

function MilestoneStep({ milestone, enquiryId, canUpdate }: MilestoneStepProps) {
  const fail = useFailureToast();
  const transition = useTransitionBookingMilestone(milestone.id, enquiryId);
  const nexts = milestoneNexts(milestone, MILESTONE_NEXT[milestone.status]);
  const name = milestoneTypeLabel(milestone.milestoneType);
  const move = (status: BookingMilestoneStatus): void =>
    transition.mutate({ status }, { onError: fail("Could not move the milestone") });
  return (
    <Stack gap={2.5}>
      <MilestoneFacts milestone={milestone} />
      <MilestoneContract milestone={milestone} enquiryId={enquiryId} canAttach={canUpdate} />
      {canUpdate ? (
        <TransitionRow
          of={name}
          nexts={nexts}
          hasForward={nexts.includes("done")}
          pending={transition.isPending}
          onMove={move}
        >
          <EditRecord of={name} title="Edit the milestone" testID="milestone-edit">
            {(done) => (
              <MilestoneEditForm milestone={milestone} enquiryId={enquiryId} onDone={done} />
            )}
          </EditRecord>
        </TransitionRow>
      ) : null}
    </Stack>
  );
}
