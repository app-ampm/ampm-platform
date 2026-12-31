import { View } from "react-native";

import type { ClientApproval, ShownVersion } from "@ampm/core";
import { Card, Icon, Row, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { recordedFor } from "@/features/approvals/approvals.format";
import { versionStory } from "@/features/approvals/decided.format";
import { RecordPicture } from "@/features/approvals/record-picture";
import { useApprovalLink } from "@/features/approvals/use-approval-link";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useApprovalsToAnswer } from "@/features/approvals/use-waiting-approvals";

import { versionLine } from "./shown-version.format";

export interface SettledCardProps {
  /** Heads it, where the page doesn't name what is settled: "Save the date, version 1". */
  readonly title?: string | undefined;
  /** What they were asked about it. */
  readonly approval: ClientApproval | null;
  /** The version they said yes to. */
  readonly version: Pick<ShownVersion, "status" | "versionNumber" | "shared" | "answer">;
  /** What else a yes means for this one: that nothing is sent, say. */
  readonly note?: string | undefined;
}

/** The next thing that needs the reader's own yes; nothing once there is none. */
function NextToDecide({ approval }: { readonly approval: ClientApproval | undefined }) {
  const link = useApprovalLink();
  const press = approval ? link(approval) : undefined;
  if (!approval || !press) return null;
  return (
    <Card
      {...press}
      padding="none"
      accessibilityLabel={`Next to decide, ${approval.title}`}
      className="flex-row items-center gap-4 rounded-md p-3 pr-5"
      testID="settled-next"
    >
      <RecordPicture
        record={approval}
        className="h-13 w-16 shrink-0 rounded md:h-15.5 md:w-21"
        isSmall
      />
      <View className="min-w-0 flex-1">
        <Text tone="muted" className="text-sm">
          Next to decide
        </Text>
        <Text weight="semibold" tone="primary">
          {approval.title}
        </Text>
      </View>
      <Icon name="arrow-right" size="sm" tone="accent" />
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
 * That a design, a menu or an invitation is settled (D-337): who said yes behind the gold tick, which version is locked,
 * and then what else waits for them.
 *
 *   <SettledCard approval={design.approval} version={version} />
 */
export function SettledCard(props: SettledCardProps) {
  const { title = "This is settled", version, note } = props;
  const readerId = useReaderId();
  const [next] = useApprovalsToAnswer();
  return (
    <>
      <Panel title={title} testID="settled">
        <Row gap={2} align="start">
          <Icon name="check" size="sm" tone="accent" className="mt-1" />
          <Text weight="semibold" tone="primary" className="min-w-0 flex-1 text-md">
            {yesLine(props, readerId)}
          </Text>
        </Row>
        <Text className="text-md">
          {`Version ${version.versionNumber} is locked. If anything should still change, ask us.`}
        </Text>
        {note ? <Text className="text-md">{note}</Text> : null}
      </Panel>
      <NextToDecide approval={next} />
    </>
  );
}
