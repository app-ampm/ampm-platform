import { useApprovals } from "@ampm/api-client";
import type { StaffApproval, WeddingProjectStaffView } from "@ampm/core";
import { Button, ListItem, Section, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { approvalKind } from "@/features/approvals/approvals.format";
import { PartError } from "@/features/day-phone/part-error";
import { weddingApprovalsHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { isToChase, waitingCell } from "./tracker.format";
import { useApprovalPermissions } from "./use-approval-permissions";

const SHOWN = 4;

function WaitingRow({ approval, now }: { readonly approval: StaffApproval; readonly now: Date }) {
  const isChased = isToChase(approval, now);
  return (
    <ListItem
      tone="plain"
      title={approval.title}
      subtitle={`${approvalKind(approval.recordType)}, version ${approval.versionNumber}`}
      trailing={
        <Text
          weight={isChased ? "semibold" : "medium"}
          tone={isChased ? "accent" : "muted"}
          className="text-sm"
        >
          {waitingCell(approval, now)}
        </Text>
      }
      testID={`with-family-${approval.id}`}
    />
  );
}

const TITLE = "Waiting on the family";

function WaitingRows({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const link = usePageLink();
  const approvals = useApprovals({ state: "waiting", projectId: wedding.id });
  const now = new Date();
  if (approvals.isError) {
    return <PartError title={TITLE} error={approvals.error} onRetry={approvals.refetch} />;
  }
  if (approvals.items.length === 0) return null;
  return (
    <Section
      title={TITLE}
      trailing={
        <Button
          variant="link"
          size="sm"
          {...link(weddingApprovalsHref(wedding.id))}
          accessibilityLabel="See all the approvals"
          testID="wedding-waiting-all"
        >
          See all
        </Button>
      }
      testID="wedding-waiting"
    >
      <RowList>
        {approvals.items.slice(0, SHOWN).map((approval) => (
          <WaitingRow key={approval.id} approval={approval} now={now} />
        ))}
      </RowList>
    </Section>
  );
}

/**
 * What the family has still to decide, on the wedding's first page (AWedding's "Waiting on the client"): each with how
 * long it has waited, in gold once it is time to ask again. Nothing while nothing waits.
 *
 *   <WaitingOnFamily wedding={wedding} />
 */
export function WaitingOnFamily({ wedding }: { readonly wedding: WeddingProjectStaffView }) {
  const { canOpen } = useApprovalPermissions(wedding);
  return canOpen ? <WaitingRows wedding={wedding} /> : null;
}
