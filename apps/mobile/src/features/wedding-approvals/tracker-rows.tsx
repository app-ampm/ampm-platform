import type { StaffApproval } from "@ampm/core";
import { Card, ListItem, StatusChip } from "@ampm/ui";

import { versionLine } from "@/features/approvals/approvals.format";
import { RecordPicture } from "@/features/approvals/record-picture";

import type { TrackerTableProps } from "./tracker-table";
import { answerChip, rowSummary, shortDay, waited } from "./tracker.format";

/** How long it has waited and by when; nothing once it is answered. */
function waitingLine(approval: StaffApproval, now: Date): string | undefined {
  if (approval.status !== "submitted") return undefined;
  const days = waited(approval, now);
  const time = days === "today" ? "Asked today" : `Waiting ${days}`;
  return `${time}, by ${shortDay(approval.answerBy, now)}`;
}

/** What the family was asked on a phone, a row each on one card; a row opens it. */
export function TrackerRows({ approvals, onOpen }: TrackerTableProps) {
  const now = new Date();
  return (
    <Card tone="paper" className="rounded-xl" testID="approvals-rows">
      {approvals.map((approval, index) => (
        <ListItem
          key={approval.id}
          tone="plain"
          title={approval.title}
          titleLines={3}
          subtitle={versionLine(approval)}
          meta={waitingLine(approval, now)}
          leading={<RecordPicture record={approval} className="h-12 w-16 rounded" isSmall />}
          footer={<StatusChip {...answerChip(approval, now)} size="sm" wraps />}
          showChevron
          onPress={() => onOpen(approval)}
          accessibilityLabel={rowSummary(approval, now)}
          className={index === 0 ? "border-t-0" : undefined}
          testID={`approval-${approval.id}`}
        />
      ))}
    </Card>
  );
}
