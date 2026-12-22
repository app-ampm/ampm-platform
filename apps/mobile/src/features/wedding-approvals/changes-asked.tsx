import { useStaffAccess } from "@ampm/api-client";
import { formatShortDay, type StaffApproval } from "@ampm/core";
import { Button, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { usePageLink } from "@/navigation/use-page-link";

function Asked({ approval }: { readonly approval: StaffApproval }) {
  const link = usePageLink();
  const canRead = useStaffAccess().holds("consultancy.enquiries.read");
  const { title, answers, opens, versionNumber } = approval;
  const last = answers.at(-1);
  if (!last) return null;
  const on = formatShortDay(last.decidedAt, new Date());
  return (
    <Stack gap={2.5} testID={`changes-${approval.id}`}>
      {last.comment ? <Text className="text-lg">{`“${last.comment}”`}</Text> : null}
      <Text tone="muted">{`${last.approver.name}, ${on}, on ${title}`}</Text>
      {canRead && opens.entityType === "hotel_enquiry" ? (
        <Button variant="secondary" {...link(`/enquiries/${opens.entityId}`)}>
          {`Write version ${versionNumber + 1}`}
        </Button>
      ) : null}
    </Stack>
  );
}

export interface ChangesAskedProps {
  /** Those a newer version has not answered yet; the caller shows no card for none. */
  readonly approvals: readonly StaffApproval[];
}

/** What the family asked to change and AMPM has not sent again yet (Admin-Approvals), in their words. */
export function ChangesAsked({ approvals }: ChangesAskedProps) {
  return (
    <Panel title="Changes asked" tone="night" testID="changes-asked">
      <Stack gap={5}>
        {approvals.map((approval) => (
          <Asked key={approval.id} approval={approval} />
        ))}
      </Stack>
    </Panel>
  );
}
