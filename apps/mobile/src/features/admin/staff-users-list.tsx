import type { StaffUserView } from "@ampm/core";
import { Avatar, ListItem, StatusChip } from "@ampm/ui";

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

export interface StaffUsersListProps {
  /** The people to show, newest first. */
  readonly users: readonly StaffUserView[];
  readonly onOpen: (userId: string) => void;
}

/** The one thing worth a chip on a narrow row: an account nobody can use, or a code still to set up. */
function RowChip({ user }: { readonly user: StaffUserView }) {
  if (user.status !== "active") {
    return (
      <StatusChip
        label={userStatusLabel(user.status)}
        tone={userStatusTone(user.status)}
        size="sm"
      />
    );
  }
  if (user.mfaEnabled) return null;
  return (
    <StatusChip label={`Code: ${signInCodeLabel(user)}`} tone={signInCodeTone(user)} size="sm" />
  );
}

/**
 * The team on a phone (Admin-People): each person with their initials, what they do and when they were
 * last here, and a chip only when something about the account needs a look. A row opens their page.
 *
 *   <StaffUsersList users={people} onOpen={openPerson} />
 */
export function StaffUsersList({ users, onOpen }: StaffUsersListProps) {
  const now = new Date();
  return (
    <TableCard testID="staff-users-list">
      {users.map((user, index) => (
        <ListItem
          key={user.id}
          tone="plain"
          leading={<Avatar name={user.name} tone="highlight" />}
          title={user.name}
          subtitle={roleSummary(user)}
          meta={`Last here: ${lastHereLabel(user.lastLoginAt, now)}`}
          trailing={<RowChip user={user} />}
          onPress={() => onOpen(user.id)}
          accessibilityLabel={`${user.name}: ${staffUserSummary(user)}`}
          className={index === 0 ? "border-t-0 px-2" : "px-2"}
          testID={`staff-user-row-${user.id}`}
        />
      ))}
    </TableCard>
  );
}
