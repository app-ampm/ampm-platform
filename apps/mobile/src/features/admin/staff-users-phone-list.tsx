import type { StaffUserView } from "@ampm/core";
import { Avatar, Icon, type PageLink } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";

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

export interface StaffUsersPhoneListProps {
  /** The people to show, newest first. */
  readonly users: readonly StaffUserView[];
  readonly linkTo: (userId: string) => PageLink;
}

/**
 * The one thing to say about an account: why nobody can use it, a code still to set up, or when they were here. A
 * reader who isn't told how they sign in reads their email instead.
 */
function standingOf(user: StaffUserView, now: Date): { standing: string; isAlert: boolean } {
  if (user.status !== "active") {
    return { standing: userStatusLabel(user), isAlert: userStatusTone(user) === "danger" };
  }
  if (!hasSignIn(user)) return { standing: user.email, isAlert: false };
  if (!user.mfaEnabled) {
    const isAlert = signInCodeTone(user) === "danger";
    return { standing: `Sign-in code: ${signInCodeLabel(user).toLowerCase()}`, isAlert };
  }
  return { standing: `Last here: ${lastHereLabel(user.lastLoginAt, now)}`, isAlert: false };
}

/**
 * The team on a phone in the team's new look: each person with their initials, what they do, and when they were last
 * here or what their account still needs. A row opens their page.
 *
 *   <StaffUsersPhoneList users={people} linkTo={linkTo} />
 */
export function StaffUsersPhoneList({ users, linkTo }: StaffUsersPhoneListProps) {
  const now = new Date();
  return (
    <RowList>
      {users.map((user, index) => (
        <PhoneRow
          key={user.id}
          leading={<Avatar name={user.name} tone="highlight" />}
          title={user.name}
          detail={roleSummary(user)}
          {...standingOf(user, now)}
          trailing={<Icon name="chevron-right" size="sm" tone="muted" />}
          press={linkTo(user.id)}
          label={`${user.name}: ${staffUserSummary(user)}`}
          isFirst={index === 0}
          testID={`staff-user-row-${user.id}`}
        />
      ))}
    </RowList>
  );
}
