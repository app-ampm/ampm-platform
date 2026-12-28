import { View } from "react-native";

import type { StaffUserView } from "@ampm/core";
import {
  Avatar,
  DataTable,
  Row,
  Text,
  useLayoutAt,
  type DataTableColumn,
  type PageLink,
} from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import {
  hasSignIn,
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

/** The state of the account: an invite not taken up, an account turned off. */
function AccountMark({ user }: { readonly user: StaffUserView }) {
  return <StatusMark label={userStatusLabel(user)} tone={userStatusTone(user)} />;
}

/** When they were last here, or why they can't be. */
function LastHereCell({ user, now }: { readonly user: StaffUserView; readonly now: Date }) {
  if (user.status !== "active" || !hasSignIn(user)) return <AccountMark user={user} />;
  return <Text>{lastHereLabel(user.lastLoginAt, now)}</Text>;
}

function CodeCell({ user }: { readonly user: StaffUserView }) {
  if (!hasSignIn(user)) return null;
  return <StatusMark label={signInCodeLabel(user)} tone={signInCodeTone(user)} />;
}

/** The last two columns: how they sign in for whoever looks after that, how to ring them for a colleague. */
function standingColumns(
  now: Date,
  isDesktop: boolean,
  isWithSignIn: boolean,
): DataTableColumn<StaffUserView>[] {
  const first = isDesktop ? 180 : 122;
  const second = isDesktop ? 180 : 118;
  if (!isWithSignIn) {
    return [
      { key: "phone", header: "Phone", width: first, render: (user) => <Text>{user.phone}</Text> },
      {
        key: "account",
        header: "Account",
        width: second,
        render: (user) => <AccountMark user={user} />,
      },
    ];
  }
  return [
    {
      key: "last-here",
      header: "Last here",
      width: first,
      render: (user) => <LastHereCell user={user} now={now} />,
    },
    {
      key: "code",
      header: "Sign-in code",
      width: second,
      render: (user) => <CodeCell user={user} />,
    },
  ];
}

// The widths add up to 600, inside the card at 768 beside the folded menu; from 1024 the columns share
// the spare width as the board does, instead of leaving it all to the person's.
function columnsAt(
  now: Date,
  isDesktop: boolean,
  isWithSignIn: boolean,
): DataTableColumn<StaffUserView>[] {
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
    ...standingColumns(now, isDesktop, isWithSignIn),
  ];
}

export interface StaffUsersTableProps {
  /** The people to show, newest first. */
  readonly users: readonly StaffUserView[];
  readonly linkTo: (userId: string) => PageLink;
}

/**
 * The team as a table from 768 (Admin-People): the person, their role, when they were last here and
 * whether they sign in with a code; a colleague sees their phone and account instead. A row opens their page. A phone has `StaffUsersList`.
 *
 *   <StaffUsersTable users={people} linkTo={linkTo} />
 */
export function StaffUsersTable({ users, linkTo }: StaffUsersTableProps) {
  const isDesktop = useLayoutAt("lg");
  return (
    <TableCard testID="staff-users-table">
      <DataTable
        columns={columnsAt(new Date(), isDesktop, users.every(hasSignIn))}
        rows={users}
        keyExtractor={(user) => user.id}
        rowLink={(user) => linkTo(user.id)}
        rowAccessibilityLabel={(user) => `${user.name}: ${staffUserSummary(user)}`}
      />
    </TableCard>
  );
}
