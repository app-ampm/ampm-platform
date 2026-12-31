import { View } from "react-native";

import { useReinviteStaffUser } from "@ampm/api-client";
import { formatShortDay, type StaffUserView } from "@ampm/core";
import {
  Button,
  DataTable,
  Text,
  useLayoutAt,
  useToast,
  type DataTableColumn,
  type PageLink,
} from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { TablePanel } from "@/components/table-panel";

import {
  hasSignIn,
  inviteToast,
  lastHereLabel,
  roleSummary,
  signInCodeLabel,
  signInCodeTone,
  staffUserSummary,
  userStatusLabel,
  userStatusTone,
} from "./admin.format";

interface CellProps {
  readonly user: StaffUserView;
}

function PersonCell({ user }: CellProps) {
  return (
    <View className="min-w-0">
      <Text weight="semibold" tone="primary" numberOfLines={2} className="text-md">
        {user.name}
      </Text>
      <Text variant="bodySmall" tone="muted" numberOfLines={1}>
        {user.email}
      </Text>
    </View>
  );
}

/** The state of the account: since when an invite waits, that it never arrived, that it is turned off. */
function AccountMark({ user, now }: CellProps & { readonly now: Date }) {
  const isWaiting = user.status === "invited" && !user.inviteFailed;
  const label = isWaiting
    ? `Invited ${formatShortDay(user.createdAt, now)}`
    : userStatusLabel(user);
  return <StatusMark label={label} tone={isWaiting ? "neutral" : userStatusTone(user)} />;
}

/** Whether they sign in with a code, or why they can't sign in at all. */
function CodeCell({ user, now }: CellProps & { readonly now: Date }) {
  if (user.status !== "active" || !hasSignIn(user)) return <AccountMark user={user} now={now} />;
  return <StatusMark label={signInCodeLabel(user)} tone={signInCodeTone(user)} />;
}

/** For whoever has not taken up the invite: it goes to the same address once more. */
function SendAgain({ user }: CellProps) {
  const toast = useToast();
  const reinvite = useReinviteStaffUser(user.id);
  return (
    <Button
      variant="link"
      size="sm"
      loading={reinvite.isPending}
      onPress={() =>
        reinvite.mutate(undefined, {
          onSuccess: (sent) => toast.show(inviteToast(sent)),
          onError: () => toast.show({ title: "We couldn’t send the invite", tone: "danger" }),
        })
      }
      accessibilityLabel={`Send again: the invite to ${user.name}`}
      testID={`invited-resend-${user.id}`}
    >
      Send again
    </Button>
  );
}

type Column = DataTableColumn<StaffUserView>;

interface TableLook {
  readonly now: Date;
  readonly isDesktop: boolean;
}

/** How they sign in and when they were last here, for whoever looks after that. */
function signInColumns({ now, isDesktop }: TableLook): Column[] {
  return [
    {
      key: "code",
      header: "Sign-in code",
      width: isDesktop ? 180 : 138,
      render: (user) => <CodeCell user={user} now={now} />,
    },
    {
      key: "last-here",
      header: "Last here",
      width: isDesktop ? 150 : 124,
      render: (user) => (
        <Text className="text-md">
          {hasSignIn(user) ? lastHereLabel(user.lastLoginAt, now) : "—"}
        </Text>
      ),
    },
  ];
}

/** How to ring them, for a colleague. */
function colleagueColumns({ now, isDesktop }: TableLook): Column[] {
  return [
    {
      key: "phone",
      header: "Phone",
      width: isDesktop ? 180 : 138,
      render: (user) => <Text className="text-md">{user.phone ?? "—"}</Text>,
    },
    {
      key: "account",
      header: "Account",
      width: isDesktop ? 150 : 124,
      render: (user) => <AccountMark user={user} now={now} />,
    },
  ];
}

const isInvited = ({ status }: StaffUserView): boolean => status === "invited";

const SEND_AGAIN: Column = {
  key: "again",
  header: "Invite",
  width: 112,
  holdsControl: isInvited,
  render: (user) => (isInvited(user) ? <SendAgain user={user} /> : null),
};

export interface StaffUsersTableProps {
  /** The people to show, newest first. */
  readonly users: readonly StaffUserView[];
  /** Whether the reader may send an invite again. */
  readonly canInvite: boolean;
  readonly linkTo: (userId: string) => PageLink;
}

/**
 * The team (APeople): the person, their role, whether they sign in with a code and when they were last here; a
 * colleague sees their phone and account instead. A row opens their page, and an invite nobody has taken up can go
 * again from there.
 *
 *   <StaffUsersTable users={people} canInvite linkTo={linkTo} />
 */
export function StaffUsersTable({ users, canInvite, linkTo }: StaffUsersTableProps) {
  const look = { now: new Date(), isDesktop: useLayoutAt("lg") };
  const columns: Column[] = [
    {
      key: "person",
      header: "Name",
      width: 176,
      grow: true,
      render: (user) => <PersonCell user={user} />,
    },
    {
      key: "role",
      header: "Role",
      width: look.isDesktop ? 230 : 160,
      render: (user) => <Text className="text-md">{roleSummary(user)}</Text>,
    },
    ...(users.every(hasSignIn) ? signInColumns(look) : colleagueColumns(look)),
    ...(canInvite && users.some(isInvited) ? [SEND_AGAIN] : []),
  ];
  return (
    <TablePanel testID="staff-users-table">
      <DataTable
        columns={columns}
        rows={users}
        keyExtractor={(user) => user.id}
        rowLink={(user) => linkTo(user.id)}
        rowAccessibilityLabel={(user) => `${user.name}: ${staffUserSummary(user)}`}
      />
    </TablePanel>
  );
}
