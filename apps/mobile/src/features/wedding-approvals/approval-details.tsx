import type { StaffApproval, WeddingProjectStaffView } from "@ampm/core";
import { Button, Stack, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { versionLine } from "@/features/approvals/approvals.format";
import { RecordPicture } from "@/features/approvals/record-picture";
import { usePageLink } from "@/navigation/use-page-link";

import { AnswerDay } from "./answer-day";
import { ApprovalAnswers } from "./approval-answers";
import { answerChip, askedInFull } from "./tracker.format";
import { useApprovalPermissions } from "./use-approval-permissions";
import { useRecordPages } from "./use-record-pages";

interface ApprovalOf {
  readonly wedding: WeddingProjectStaffView;
  readonly approval: StaffApproval;
}

function OpenRecord({ wedding, approval }: ApprovalOf) {
  const link = usePageLink();
  const page = useRecordPages(wedding)(approval.opens);
  if (!page) return null;
  return (
    <Button
      variant="secondary"
      fullWidth
      iconEnd="arrow-right"
      {...link(page.href)}
      testID="approval-open-record"
    >
      {page.label}
    </Button>
  );
}

export interface ApprovalDetailsProps extends ApprovalOf {
  readonly onClose: () => void;
}

/** One approval in full: what and when, who has said what and what shows it, and the day, for who may move it. */
export function ApprovalDetails({ wedding, approval, onClose }: ApprovalDetailsProps) {
  const { canChase } = useApprovalPermissions(wedding);
  const now = new Date();
  return (
    <Stack gap={4}>
      {approval.pictureUrl ? (
        <RecordPicture record={approval} className="h-36 w-full rounded-md" />
      ) : null}
      <Stack gap={1.5}>
        <Text weight="semibold" tone="primary">
          {versionLine(approval)}
        </Text>
        <Text tone="muted">{askedInFull(approval, now)}</Text>
        <StatusMark {...answerChip(approval, now)} />
      </Stack>
      <ApprovalAnswers approval={approval} />
      {canChase && approval.status === "submitted" ? (
        <AnswerDay key={approval.answerBy} approval={approval} onMoved={onClose} />
      ) : null}
      <OpenRecord wedding={wedding} approval={approval} />
    </Stack>
  );
}
