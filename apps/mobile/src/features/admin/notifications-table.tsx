import { View } from "react-native";

import type { NotificationView } from "@ampm/core";
import { DataTable, Text, type DataTableColumn } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import { messageName } from "./message-names";
import {
  notificationChannelLabel,
  notificationStatusLabel,
  notificationStatusTone,
  notificationSummary,
} from "./notifications.format";
import { whenLabel } from "./when.format";

// The widths leave room for the open message beside the table at 1280.
const columnsAt = (now: Date): DataTableColumn<NotificationView>[] => [
  {
    key: "when",
    header: "When",
    width: 155,
    render: ({ id, createdAt }) => (
      <View testID={`notification-row-${id}`}>
        <Text weight="semibold" tone="primary" className="text-md tabular-nums">
          {whenLabel(createdAt, now)}
        </Text>
      </View>
    ),
  },
  {
    key: "message",
    header: "Message",
    width: 150,
    grow: true,
    render: ({ templateKey }) => (
      <Text numberOfLines={2} className="text-md">
        {messageName(templateKey)}
      </Text>
    ),
  },
  {
    key: "channel",
    header: "How",
    width: 125,
    render: ({ channel }) => <Text className="text-md">{notificationChannelLabel(channel)}</Text>,
  },
  {
    key: "status",
    header: "Where it is",
    width: 120,
    render: ({ status }) => (
      <StatusMark label={notificationStatusLabel(status)} tone={notificationStatusTone(status)} />
    ),
  },
];

export interface NotificationsTableProps {
  /** The messages, newest first. */
  readonly items: readonly NotificationView[];
  readonly onOpen: (notification: NotificationView) => void;
  /** The message open beside the table. */
  readonly openId: string | undefined;
}

/**
 * The messages AMPM has sent, newest first, after the history (AHistory): when, what it was, how it went and whether it
 * arrived. A row opens the whole record.
 *
 *   <NotificationsTable items={items} onOpen={pick} openId={beside?.id} />
 */
export function NotificationsTable({ items, onOpen, openId }: NotificationsTableProps) {
  return (
    <TablePanel testID="notifications-table">
      <DataTable
        columns={columnsAt(new Date())}
        rows={items}
        keyExtractor={({ id }) => id}
        onRowPress={onOpen}
        rowAccessibilityLabel={notificationSummary}
        selectedKey={openId}
      />
    </TablePanel>
  );
}
