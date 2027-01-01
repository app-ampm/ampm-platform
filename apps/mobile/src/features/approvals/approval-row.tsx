import { View } from "react-native";

import { Card, Text, type PageLink } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import type { AnswerChip } from "./decided.format";

export interface ApprovalRowProps {
  readonly title: string;
  /** What it is, or when it was settled. */
  readonly line: string;
  /** Where it stands, at the end of the row. */
  readonly chip: AnswerChip;
  /** Its own page; nothing to press for a kind that has none. */
  readonly link: PageLink | undefined;
  /** The one that is shown beside the list. */
  readonly isShown?: boolean | undefined;
  readonly testID: string;
}

/**
 * One thing of the list at the left of a desk (AApprovals), waiting or decided: what it is, and where it stands.
 *
 *   <ApprovalRow title="Sangeet stage" line="Design, version 3, from Ishaan" chip={chip} link={link} testID="…" />
 */
export function ApprovalRow(props: ApprovalRowProps) {
  const { title, line, chip, link, isShown = false, testID } = props;
  return (
    <Card
      padding="none"
      {...link}
      selected={isShown}
      aria-current={isShown}
      accessibilityLabel={[title, line, chip.label].join(", ")}
      className="min-h-18 flex-row items-center gap-3 rounded px-4.5 py-3"
      testID={testID}
    >
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary">
          {title}
        </Text>
        <Text className="text-sm">{line}</Text>
      </View>
      <View className="max-w-40 shrink-0 items-end">
        <StatusMark {...chip} />
      </View>
    </Card>
  );
}
