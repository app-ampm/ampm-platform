import { useStaffAccess } from "@ampm/api-client";
import type { StaffApproval, WeddingProjectStaffView } from "@ampm/core";
import { Button, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { versionLine } from "@/features/approvals/approvals.format";
import { RecordPicture } from "@/features/approvals/record-picture";
import { usePageLink } from "@/navigation/use-page-link";

import { AnswerDay } from "./answer-day";
import { ApprovalAnswers } from "./approval-answers";
import { answerChip, askedLine } from "./tracker.format";
import { useApprovalPermissions } from "./use-approval-permissions";

/** The enquiry its proposal is worked on, for someone who reads enquiries. */
function OpenRecord({ approval }: { readonly approval: StaffApproval }) {
  const link = usePageLink();
  const canRead = useStaffAccess().holds("consultancy.enquiries.read");
  const { entityType, entityId } = approval.opens;
  if (!canRead || entityType !== "hotel_enquiry") return null;
  return (
    <Button
      variant="secondary"
      fullWidth
      iconEnd="arrow-right"
      {...link(`/enquiries/${entityId}`)}
      testID="approval-open-record"
    >
      Open the proposal
    </Button>
  );
}

export interface ApprovalDetailsProps {
  readonly wedding: WeddingProjectStaffView;
  readonly approval: StaffApproval;
  readonly onClose: () => void;
}

/** One approval in full: what and when, who has said what and what shows it, and the day, for who may move it. */
export function ApprovalDetails({ wedding, approval, onClose }: ApprovalDetailsProps) {
  const { canChase } = useApprovalPermissions(wedding);
  const now = new Date();
  return (
    <Stack gap={4}>
      <RecordPicture record={approval} className="h-36 w-full rounded-xl" />
      <Stack gap={1.5}>
        <Text weight="bold">{versionLine(approval)}</Text>
        <Text tone="muted">{askedLine(approval, now)}</Text>
        <Row>
          <StatusChip {...answerChip(approval, now)} wraps />
        </Row>
      </Stack>
      <ApprovalAnswers approval={approval} />
      {canChase && approval.status === "submitted" ? (
        <AnswerDay key={approval.answerBy} approval={approval} onMoved={onClose} />
      ) : null}
      <OpenRecord approval={approval} />
    </Stack>
  );
}
