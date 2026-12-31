import { View } from "react-native";

import type { StaffApproval } from "@ampm/core";
import { ListItem, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import type { TrackerTableProps } from "./tracker-table";
import { answeredWords, outcomeMark, rowSummary } from "./tracker.format";

interface AnsweredRowProps extends Pick<TrackerTableProps, "onOpen"> {
  readonly approval: StaffApproval;
}

function AnsweredRow({ approval, onOpen }: AnsweredRowProps) {
  const now = new Date();
  const { line, meta, day } = answeredWords(approval, now);
  return (
    <ListItem
      tone="plain"
      title={`${approval.title}, version\u00A0${approval.versionNumber}`}
      titleLines={3}
      subtitle={line}
      subtitleLines={4}
      footer={
        meta ? (
          <Text tone="muted" className="text-sm">
            {meta}
          </Text>
        ) : undefined
      }
      trailing={
        <View className="items-end gap-0.5">
          <StatusMark {...outcomeMark(approval)} />
          {day ? (
            <Text tone="muted" className="text-xs">
              {day}
            </Text>
          ) : null}
        </View>
      }
      showChevron
      onPress={() => onOpen(approval)}
      accessibilityLabel={rowSummary(approval, now)}
      testID={`approval-${approval.id}`}
    />
  );
}

/**
 * What the family has answered, the newest first (AApprTeam's "Answered"): who said yes and when, or in their own words
 * what they want changed. A row opens it.
 *
 *   <AnsweredRows approvals={decided} onOpen={open} />
 */
export function AnsweredRows({ approvals, onOpen }: TrackerTableProps) {
  return (
    <View testID="approvals-answered">
      <RowList>
        {approvals.map((approval) => (
          <AnsweredRow key={approval.id} approval={approval} onOpen={onOpen} />
        ))}
      </RowList>
    </View>
  );
}
