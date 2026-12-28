import {
  countWord,
  isAppError,
  type StaffUserPage,
  type StaffUserView,
  type UserStatus,
} from "@ampm/core";
import { STAFF_ROLES } from "@ampm/policy";
import type { StatusTone } from "@ampm/ui";

import { whenLabel } from "./when.format";

/*
 * The words of the people pages (Admin-People): an account's state, whether they sign in with a code, and
 * role keys as their names. No data fetching and no rules: what may change to what lives on the server.
 */

const STATUS_LABEL: Record<UserStatus, string> = {
  invited: "Invited",
  active: "Active",
  disabled: "Turned off",
  locked: "Locked out",
};

/** Deep peacock once they are in, pale gold while we wait for them, gold when they need a hand. */
const STATUS_TONE: Record<UserStatus, StatusTone> = {
  invited: "warning",
  active: "success",
  disabled: "neutral",
  locked: "danger",
};

/** What the state of an account is read from: an invite that never arrived says so (D-277). */
type AccountState = Pick<StaffUserView, "status" | "inviteFailed">;

export function userStatusLabel(user: AccountState): string {
  return user.inviteFailed ? "Invite didn’t arrive" : STATUS_LABEL[user.status];
}

export function userStatusTone(user: AccountState): StatusTone {
  return user.inviteFailed ? "danger" : STATUS_TONE[user.status];
}

/** What the page says once an invite was asked for: on its way, or already known not to have arrived. */
export function inviteToast(user: Pick<StaffUserView, "email" | "inviteFailed">): {
  title: string;
  tone: "success" | "danger";
} {
  return user.inviteFailed
    ? { title: `The invite to ${user.email} didn’t go through`, tone: "danger" }
    : { title: `Invite sent to ${user.email}`, tone: "success" };
}

/**
 * Why the server refused a change to someone's account ("They are the only Super Admin. Make someone
 * else a Super Admin first"), or `otherwise` when the reason is not one a person can act on.
 */
export function refusalReason(error: unknown, otherwise: string): string {
  return isAppError(error) && error.code === "conflict" ? error.message : otherwise;
}

// The staff-user view carries role *keys* ("super_admin", "sales"), the roleKey column the API
// serialises — not the "SA"/"SM" codes `me.roles` uses — so the lookup is keyed by `.key`.
const ROLE_NAME_BY_KEY = new Map<string, string>(
  Object.values(STAFF_ROLES).map((role) => [role.key, role.name]),
);

/** A role key as its display name ("super_admin" is "Super Admin"); an unknown key shows as itself. */
export function roleName(roleKey: string): string {
  return ROLE_NAME_BY_KEY.get(roleKey) ?? roleKey;
}

/**
 * The user's roles as one line: "Super Admin, Sales assistant"; "No roles" when they hold none. Each
 * role reads as the name the API sends (`roleNames`, D-164), so a custom role shows its name, not its
 * generated key; a name an older API left out falls back to the system role's (`roleName`).
 */
export function roleSummary(user: Pick<StaffUserView, "roles" | "roleNames">): string {
  if (user.roles.length === 0) return "No roles";
  return user.roles.map((key, i) => user.roleNames[i] ?? roleName(key)).join(", ");
}

/** Someone whose sign-in this reader may see: a Super Admin's view of them. */
export type StaffUserWithSignIn = StaffUserView &
  Required<Pick<StaffUserView, "mfaEnabled" | "lastLoginAt">>;

/** Whether the server told this reader how and when they sign in; it leaves that out for a colleague. */
export function hasSignIn(user: StaffUserView): user is StaffUserWithSignIn {
  return user.mfaEnabled !== undefined && user.lastLoginAt !== undefined;
}

/** When they were last here: "Today, 09:10", or "Never" while they have not signed in. */
export function lastHereLabel(lastLoginAt: string | null, now: Date): string {
  return lastLoginAt ? whenLabel(lastLoginAt, now) : "Never";
}

/** Whether they sign in with a code from their authenticator app, after the password. */
export function signInCodeLabel(user: Pick<StaffUserView, "mfaEnabled" | "status">): string {
  if (user.mfaEnabled) return "Yes";
  return user.status === "disabled" ? "No" : "Not set up";
}

/** Gold when it still has to be set up, and quiet for an account nobody can use. */
export function signInCodeTone(user: Pick<StaffUserView, "mfaEnabled" | "status">): StatusTone {
  if (user.mfaEnabled) return "success";
  return user.status === "disabled" ? "neutral" : "danger";
}

/** What a row reads after the name, for a screen reader: the roles and the state of the account. */
export function staffUserSummary(user: StaffUserView): string {
  return `${roleSummary(user)}, ${userStatusLabel(user)}`;
}

/** The page's title: "14 people" once every one of them is loaded, and "People" before that. */
export function peopleTitle(page: StaffUserPage | undefined): string {
  if (!page || page.nextCursor || page.items.length === 0) return "People";
  return page.items.length === 1 ? "One person" : `${page.items.length} people`;
}

/** The people whose name or email has these words in it; everyone for no words. */
export function peopleMatching(
  users: readonly StaffUserView[],
  words: string,
): readonly StaffUserView[] {
  const wanted = words.trim().toLowerCase();
  if (!wanted) return users;
  return users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(wanted));
}

/** The heading over whoever still has to accept: "Waiting for one person", "Waiting for 12 people". */
export function waitingTitle(count: number): string {
  return `Waiting for ${countWord(count)} ${count === 1 ? "person" : "people"}`;
}
