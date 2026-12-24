import type { Href } from "expo-router";

import { useStaffAccess } from "@ampm/api-client";
import type { StaffApproval, WeddingProjectStaffView } from "@ampm/core";
import { Button, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { versionLine } from "@/features/approvals/approvals.format";
import { RecordPicture } from "@/features/approvals/record-picture";
import { useBudgetPermissions } from "@/features/wedding-budget/use-budget-permissions";
import { useDesignPermissions } from "@/features/wedding-designs/use-design-permissions";
import { useInvitationPermissions } from "@/features/wedding-invitations/use-invitation-permissions";
import { useVendorOptionPermissions } from "@/features/wedding-vendors/use-vendor-option-permissions";
import {
  weddingBudgetLineHref,
  weddingDesignHref,
  weddingInvitationHref,
  weddingVendorHref,
} from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { AnswerDay } from "./answer-day";
import { ApprovalAnswers } from "./approval-answers";
import { answerChip, askedLine } from "./tracker.format";
import { useApprovalPermissions } from "./use-approval-permissions";

interface ApprovalOf {
  readonly wedding: WeddingProjectStaffView;
  readonly approval: StaffApproval;
}

/** Where the team works on what was asked, and what the way there says; null for someone who may not go. */
function useRecordPage({ wedding, approval }: ApprovalOf): { href: Href; label: string } | null {
  const readsEnquiries = useStaffAccess().holds("consultancy.enquiries.read");
  const { canOpen: readsBudget } = useBudgetPermissions(wedding);
  const { canOpen: readsVendors } = useVendorOptionPermissions(wedding);
  const { canOpen: readsDesigns } = useDesignPermissions(wedding);
  const { canOpen: readsInvitations } = useInvitationPermissions(wedding);
  const { entityType, entityId } = approval.opens;
  if (entityType === "hotel_enquiry" && readsEnquiries) {
    return { href: `/enquiries/${entityId}`, label: "Open the proposal" };
  }
  if (entityType === "vendor_assignment" && readsVendors) {
    return { href: weddingVendorHref(wedding.id, entityId), label: "Open the vendor" };
  }
  if (entityType === "design_item" && readsDesigns) {
    return { href: weddingDesignHref(wedding.id, entityId), label: "Open the design" };
  }
  if (entityType === "invitation" && readsInvitations) {
    return { href: weddingInvitationHref(wedding.id, entityId), label: "Open the invitation" };
  }
  if (entityType !== "budget_line" || !readsBudget) return null;
  return { href: weddingBudgetLineHref(wedding.id, entityId), label: "Open the budget line" };
}

function OpenRecord(of: ApprovalOf) {
  const link = usePageLink();
  const page = useRecordPage(of);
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
      <OpenRecord wedding={wedding} approval={approval} />
    </Stack>
  );
}
