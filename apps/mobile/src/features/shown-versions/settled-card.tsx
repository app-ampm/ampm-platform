import { View } from "react-native";

import type { ClientApproval, ShownVersion } from "@ampm/core";
import { Card, Icon, Row, Text } from "@ampm/ui";

import { recordedFor } from "@/features/approvals/approvals.format";
import { versionStory } from "@/features/approvals/decided.format";
import { RecordPicture } from "@/features/approvals/record-picture";
import { useApprovalLink } from "@/features/approvals/use-approval-link";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useApprovalsToAnswer } from "@/features/approvals/use-waiting-approvals";

import { versionLine } from "./shown-version.format";

export interface SettledCardProps {
  /** What they were asked about it. */
  readonly approval: ClientApproval | null;
  /** The version they said yes to. */
  readonly version: Pick<ShownVersion, "status" | "versionNumber" | "shared" | "answer">;
  /** What else a yes means for this one: that nothing is sent, say. */
  readonly note?: string | undefined;
}

/** The next thing that needs the reader's own yes (App-Approved); nothing once there is none. */
function NextToDecide({ approval }: { readonly approval: ClientApproval | undefined }) {
  const link = useApprovalLink();
  const press = approval ? link(approval) : undefined;
  if (!approval || !press) return null;
  return (
    <Card
      {...press}
      accessibilityLabel={`Next to decide, ${approval.title}`}
      className="flex-row items-center gap-3.5 rounded-xl p-3 pr-4"
      testID="settled-next"
    >
      <RecordPicture record={approval} className="h-16 w-16 shrink-0 rounded-lg" isSmall />
      <View className="min-w-0 flex-1">
        <Text tone="muted" className="text-md">
          Next to decide
        </Text>
        <Text variant="heading" className="text-xl">
          {approval.title}
        </Text>
      </View>
      <Icon name="arrow-right" />
    </Card>
  );
}

/** Who said yes and when, and that AMPM wrote it down where it did. */
function yesLine({ approval, version }: SettledCardProps, readerId: string): string {
  const now = new Date();
  if (!approval) return `${versionLine(version, readerId, now)}.`;
  const said = versionStory(approval, readerId, now) ?? versionLine(version, readerId, now);
  const recorded = recordedFor(approval, readerId);
  return recorded ? `${said}. AMPM wrote it down for ${recorded}.` : `${said}.`;
}

/**
 * That a design or an invitation is settled (App-Approved, D-337): which version is locked and who said yes, on deep
 * peacock, then what else waits for them.
 *
 *   <SettledCard approval={design.approval} version={version} />
 */
export function SettledCard(props: SettledCardProps) {
  const readerId = useReaderId();
  const [next] = useApprovalsToAnswer();
  return (
    <>
      <Card tone="peacock" className="gap-1.5 rounded-xl p-4.5" testID="settled">
        <Row gap={2.5}>
          <Icon name="check-circle" />
          <Text variant="heading" accessibilityRole="header" className="min-w-0 flex-1 text-xl">
            This is settled
          </Text>
        </Row>
        <Text>{yesLine(props, readerId)}</Text>
        <Text>{`Version ${props.version.versionNumber} is locked. If anything should still change, ask us.`}</Text>
        {props.note ? <Text>{props.note}</Text> : null}
      </Card>
      <NextToDecide approval={next} />
    </>
  );
}
