import { use } from "react";
import { View } from "react-native";

import type { VerificationQueueItem } from "@ampm/core";
import { Stack, StatusChip, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TeamLookContext } from "@/navigation/team-look";

import { HotelNameCell } from "./hotel-name-cell";
import { checkedAgo } from "./hotels-list.format";
import { useRoomForAllColumns } from "./use-room-for-all-columns";
import { checkedByText, FIELD_GROUP_LABELS, queueDueLabel } from "./verification-queue.format";

type Column = DataTableColumn<VerificationQueueItem>;

const HOTEL: Column = {
  key: "hotel",
  header: "Hotel",
  width: 215,
  grow: true,
  render: (item) => (
    <HotelNameCell hotelId={item.hotelId} name={item.hotelName} place={item.destinationName} />
  ),
};

const GROUP: Column = {
  key: "group",
  header: "What",
  width: 120,
  render: (item) => <Text>{FIELD_GROUP_LABELS[item.fieldGroup]}</Text>,
};

const CHECKED: Column = {
  key: "verified",
  header: "Last checked",
  width: 170,
  render: (item) => (
    <View>
      <Text weight="bold">
        {item.verifiedAt ? checkedAgo(item.verifiedAt, new Date()) : "Never"}
      </Text>
      <Text tone="muted" className="text-md">
        {checkedByText(item)}
      </Text>
    </View>
  ),
};

/** Whether it is old, or until when it is good: words in the team's new look, a chip before it. */
function DueMark({ item }: { readonly item: VerificationQueueItem }) {
  const isPlain = use(TeamLookContext) !== null;
  const isOld = item.status === "stale";
  if (isPlain)
    return <StatusMark label={queueDueLabel(item)} tone={isOld ? "danger" : "neutral"} />;
  return (
    <StatusChip
      label={queueDueLabel(item)}
      tone={isOld ? "neutral" : "warning"}
      icon={isOld ? "history" : undefined}
      size="sm"
    />
  );
}

const DUE: Column = {
  key: "due",
  header: "Good until",
  width: 165,
  render: (item) => <DueMark item={item} />,
};

/** When it turns old, with who checked it last, where the check has no column of its own. */
const DUE_AND_CHECKED: Column = {
  ...DUE,
  width: 185,
  render: (item) => (
    <Stack gap={1}>
      {DUE.render(item)}
      <Text tone="muted" className="text-md">
        {item.verifiedAt ? checkedByText(item) : "Never checked"}
      </Text>
    </Stack>
  ),
};

/**
 * The queue's columns (Admin-Checks): the hotel, what is to be checked there, when it was last checked and
 * by whom, and when that turns old. Below 768 the table stacks each row, so a phone reads them in full.
 */
export const VERIFICATION_QUEUE_COLUMNS: readonly Column[] = [HOTEL, GROUP, CHECKED, DUE];

/** Between a phone and the boards' width: three columns, which fit the card. */
const NARROW_COLUMNS: readonly Column[] = [HOTEL, GROUP, DUE_AND_CHECKED];

/** The queue's columns for this window. */
export function useQueueColumns(): readonly Column[] {
  return useRoomForAllColumns() ? VERIFICATION_QUEUE_COLUMNS : NARROW_COLUMNS;
}
