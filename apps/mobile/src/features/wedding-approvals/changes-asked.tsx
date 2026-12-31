import { formatNearDay, type StaffApproval, type WeddingProjectStaffView } from "@ampm/core";
import { Button, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

import { useRecordPages } from "./use-record-pages";

interface AskedProps {
  readonly wedding: WeddingProjectStaffView;
  readonly approval: StaffApproval;
}

/** Those whose versions are added on a page of their own, not written afresh. */
const ADDED: readonly StaffApproval["recordType"][] = [
  "design_version",
  "invitation_version",
  "menu_version",
];

function Asked({ wedding, approval }: AskedProps) {
  const link = usePageLink();
  // An amount is asked for again from the approvals, not written on a page of its own.
  const { opens } = approval;
  const page = useRecordPages(wedding)(opens);
  const isWritten = page !== null && opens.entityType !== "budget_line";
  const { title, answers, versionNumber, recordType } = approval;
  const last = answers.at(-1);
  if (!last) return null;
  const on = formatNearDay(last.decidedAt, new Date());
  return (
    <Stack gap={2.5} testID={`changes-${approval.id}`}>
      {last.comment ? <Text tone="primary" className="text-md">{`“${last.comment}”`}</Text> : null}
      <Text tone="muted" className="text-sm">{`${last.approver.name}, ${on}, on ${title}`}</Text>
      {isWritten ? (
        <Button variant="secondary" size="sm" className="self-start" {...link(page.href)}>
          {`${ADDED.includes(recordType) ? "Add" : "Write"} version ${versionNumber + 1}`}
        </Button>
      ) : null}
    </Stack>
  );
}

export interface ChangesAskedProps extends Pick<AskedProps, "wedding"> {
  /** Those a newer version has not answered yet; the caller shows no card for none. */
  readonly approvals: readonly StaffApproval[];
}

/** What the family asked to change and AMPM has not sent again yet (AApprTeam), in their words. */
export function ChangesAsked({ wedding, approvals }: ChangesAskedProps) {
  return (
    <Panel title="Changes asked" testID="changes-asked">
      <Stack gap={5}>
        {approvals.map((approval) => (
          <Asked key={approval.id} wedding={wedding} approval={approval} />
        ))}
      </Stack>
    </Panel>
  );
}
