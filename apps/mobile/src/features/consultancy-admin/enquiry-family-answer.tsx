import { useProposalApproval } from "@ampm/api-client";
import { Button, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { answerChip, askedLine } from "@/features/wedding-approvals/tracker.format";
import { weddingApprovalsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

export interface EnquiryFamilyAnswerProps {
  readonly proposalId: string;
}

/**
 * Where a proposal on a wedding stands with the family (D-317): who has said what, by when they were asked,
 * and the way to the wedding's approvals. Nothing for a proposal that asks no family.
 *
 *   <EnquiryFamilyAnswer proposalId={proposal.id} />
 */
export function EnquiryFamilyAnswer({ proposalId }: EnquiryFamilyAnswerProps) {
  const link = usePageLink();
  const approval = useProposalApproval(proposalId).data;
  if (!approval) return null;
  const now = new Date();
  return (
    <Stack gap={2} className="border-t border-subtle pt-3" testID="enquiry-family-answer">
      <Row gap={3} justify="between" align="center" wrap>
        <Text weight="bold">{`The family of ${approval.wedding.name}`}</Text>
        <StatusChip {...answerChip(approval, now)} size="sm" wraps />
      </Row>
      <Text tone="muted">{askedLine(approval, now)}</Text>
      <Button
        variant="link"
        size="sm"
        iconEnd="arrow-right"
        {...link(weddingApprovalsHref(approval.wedding.id))}
        testID="enquiry-to-approvals"
      >
        See the wedding’s approvals
      </Button>
    </Stack>
  );
}
