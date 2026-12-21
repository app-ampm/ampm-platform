import { View } from "react-native";

import type { StaffUserView } from "@ampm/core";
import {
  Avatar,
  DataTable,
  Row,
  StatusChip,
  Text,
  useLayoutAt,
  type DataTableColumn,
} from "@ampm/ui";

import {
  lastHereLabel,
  roleSummary,
  signInCodeLabel,
  signInCodeTone,
  staffUserSummary,
  userStatusLabel,
  userStatusTone,
} from "./admin.format";
import { TableCard } from "./table-card";

function PersonCell({ user }: { readonly user: StaffUserView }) {
  return (
    <Row gap={3}>
      <Avatar name={user.name} tone="highlight" />
      <View className="min-w-0 flex-1">
        <Text weight="extrabold" numberOfLines={1}>
          {user.name}
        </Text>
        <Text tone="muted" numberOfLines={1} className="text-md">
          {user.email}
        </Text>
      </View>
    </Row>
  );
}

/** When they were last here, or why they can't be: an invite not taken up, an account turned off. */
function LastHereCell({ user, now }: { readonly user: StaffUserView; readonly now: Date }) {
  if (user.status !== "active") {
    return (
      <StatusChip
        label={userStatusLabel(user.status)}
        tone={userStatusTone(user.status)}
        size="sm"
      />
    );
  }
  return <Text>{lastHereLabel(user.lastLoginAt, now)}</Text>;
}

// The widths add up to 600, inside the card at 768 beside the folded menu; from 1024 the columns share
// the spare width as the board does, instead of leaving it all to the person's.
function columnsAt(now: Date, isDesktop: boolean): DataTableColumn<StaffUserView>[] {
  return [
    {
      key: "person",
      header: "Person",
      width: 190,
      grow: true,
      render: (user) => <PersonCell user={user} />,
    },
    {
      key: "role",
      header: "Role",
      width: isDesktop ? 240 : 170,
      render: (user) => <Text numberOfLines={3}>{roleSummary(user)}</Text>,
    },
    {
      key: "last-here",
      header: "Last here",
      width: isDesktop ? 180 : 122,
      render: (user) => <LastHereCell user={user} now={now} />,
    },
    {
      key: "code",
      header: "Sign-in code",
      width: isDesktop ? 180 : 118,
      render: (user) => (
        <StatusChip label={signInCodeLabel(user)} tone={signInCodeTone(user)} size="sm" />
      ),
    },
  ];
}

export interface StaffUsersTableProps {
  /** The people to show, newest first. */
  readonly users: readonly StaffUserView[];
  readonly onOpen: (userId: string) => void;
}

/**
 * The team as a table from 768 (Admin-People): the person, their role, when they were last here and
 * whether they sign in with a code. A row opens their page. A phone has `StaffUsersList`.
 *
 *   <StaffUsersTable users={people} onOpen={openPerson} />
 */
export function StaffUsersTable({ users, onOpen }: StaffUsersTableProps) {
  const isDesktop = useLayoutAt("lg");
  return (
    <TableCard testID="staff-users-table">
      <DataTable
        columns={columnsAt(new Date(), isDesktop)}
        rows={users}
        keyExtractor={(user) => user.id}
        onRowPress={(user) => onOpen(user.id)}
        rowAccessibilityLabel={(user) => `${user.name}: ${staffUserSummary(user)}`}
      />
    </TableCard>
  );
}
