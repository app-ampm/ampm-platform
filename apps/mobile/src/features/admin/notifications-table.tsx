import { use } from "react";

import type { NotificationView } from "@ampm/core";
import { DataTable, Text, useLayoutAt, type DataTableColumn } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";
import { TeamLookContext } from "@/navigation/team-look";

import { messageName } from "./message-names";
import {
  notificationChannelLabel,
  notificationStatusLabel,
  notificationStatusTone,
  notificationSummary,
} from "./notifications.format";
import { TableCard } from "./table-card";
import { whenLabel } from "./when.format";

function Arrived({ status }: Pick<NotificationView, "status">) {
  return (
    <StatusMark label={notificationStatusLabel(status)} tone={notificationStatusTone(status)} />
  );
}

function columnsAt(now: Date): DataTableColumn<NotificationView>[] {
  return [
    {
      key: "when",
      header: "When",
      width: 150,
      render: (notification) => (
        <Text tone="muted" weight="bold" className="text-md">
          {whenLabel(notification.createdAt, now)}
        </Text>
      ),
    },
    {
      key: "message",
      header: "Message",
      width: 180,
      grow: true,
      render: (notification) => (
        <Text weight="bold" numberOfLines={2}>
          {messageName(notification.templateKey)}
        </Text>
      ),
    },
    {
      key: "channel",
      header: "How",
      width: 130,
      render: (notification) => <Text>{notificationChannelLabel(notification.channel)}</Text>,
    },
    {
      key: "status",
      header: "Where it is",
      width: 130,
      render: ({ status }) => <Arrived status={status} />,
    },
  ];
}

export interface NotificationsTableProps {
  /** The messages, newest first. */
  readonly items: readonly NotificationView[];
  readonly onOpen: (notification: NotificationView) => void;
}

/** On a phone in the team's new look: the message, how and when it went, and whether it arrived. */
function PhoneList({ items, onOpen }: NotificationsTableProps) {
  const now = new Date();
  return (
    <RowList>
      {items.map((notification, index) => (
        <PhoneRow
          key={notification.id}
          title={messageName(notification.templateKey)}
          detail={`${notificationChannelLabel(notification.channel)}. ${whenLabel(notification.createdAt, now)}`}
          trailing={<Arrived status={notification.status} />}
          press={{ onPress: () => onOpen(notification) }}
          label={notificationSummary(notification)}
          isFirst={index === 0}
          testID={`notification-row-${notification.id}`}
        />
      ))}
    </RowList>
  );
}

/**
 * The messages AMPM has sent, newest first: when, what it was, how it went and whether it arrived. A row opens the
 * whole record.
 *
 *   <NotificationsTable items={items} onOpen={setSelected} />
 */
export function NotificationsTable({ items, onOpen }: NotificationsTableProps) {
  const isNewLook = use(TeamLookContext) !== null;
  const isWide = useLayoutAt("md");
  if (isNewLook && !isWide) return <PhoneList items={items} onOpen={onOpen} />;
  return (
    <TableCard testID="notifications-table">
      <DataTable
        columns={columnsAt(new Date())}
        rows={items}
        keyExtractor={(notification) => notification.id}
        onRowPress={onOpen}
        rowAccessibilityLabel={notificationSummary}
      />
    </TableCard>
  );
}
