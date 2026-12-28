import type { StaffUserView } from "@ampm/core";
import { Avatar, ListItem, StatusChip, type PageLink } from "@ampm/ui";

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

export interface StaffUsersListProps {
  /** The people to show, newest first. */
  readonly users: readonly StaffUserView[];
  readonly linkTo: (userId: string) => PageLink;
}

/** The one thing worth a chip on a narrow row: an account nobody can use, or a code still to set up. */
function RowChip({ user }: { readonly user: StaffUserView }) {
  if (user.status !== "active") {
    return <StatusChip label={userStatusLabel(user)} tone={userStatusTone(user)} size="sm" />;
  }
  if (!hasSignIn(user) || user.mfaEnabled) return null;
  return (
    <StatusChip label={`Code: ${signInCodeLabel(user)}`} tone={signInCodeTone(user)} size="sm" />
  );
}

/**
 * The team on a phone (Admin-People): each person with their initials, what they do and when they were
 * last here (their email, for a reader who isn't told that), and a chip only when something about the account needs a look. A row opens their page.
 *
 *   <StaffUsersList users={people} linkTo={linkTo} />
 */
export function StaffUsersList({ users, linkTo }: StaffUsersListProps) {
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
          meta={hasSignIn(user) ? `Last here: ${lastHereLabel(user.lastLoginAt, now)}` : user.email}
          trailing={<RowChip user={user} />}
          {...linkTo(user.id)}
          accessibilityLabel={`${user.name}: ${staffUserSummary(user)}`}
          className={index === 0 ? "border-t-0 px-2" : "px-2"}
          testID={`staff-user-row-${user.id}`}
        />
      ))}
    </TableCard>
  );
}
