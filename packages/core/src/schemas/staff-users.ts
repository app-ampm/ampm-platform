import { z } from "zod";

import { authenticatorCode } from "./authenticator-code.js";
import { cursorQuery, isoDateTime, page, uuid } from "./common.js";

/*
 * Contracts for staff-user administration (Module A, sprint-4 feature 5.1). The view never carries the
 * identity subject or any token — those are RESTRICTED. Role assignment is the separate /admin/users
 * surface (slice 6a); invite delivery and activation are feature 5.2. One schema, three consumers.
 */

/** The account statuses (schema.prisma UserStatus); `locked` is set by the identity service, not here. */
export const userStatus = z.enum(["invited", "active", "disabled", "locked"]);
export type UserStatus = z.infer<typeof userStatus>;

/** A staff user as the admin directory shows it. */
export const staffUserView = z.object({
  id: uuid,
  name: z.string(),
  email: z.string().email(),
  phone: z.string().nullable(),
  status: userStatus,
  /** Whether they sign in with a code, and when they last did: left out for a reader who doesn't look after logins. */
  mfaEnabled: z.boolean().optional(),
  lastLoginAt: isoDateTime.nullable().optional(),
  roles: z.array(z.string()),
  /**
   * Each role's display name, in the order of `roles`: a custom role reads as its name ("Sales
   * assistant"), never its generated key (D-164). Empty from an API older than the field.
   */
  roleNames: z.array(z.string()).default([]),
  createdAt: isoDateTime,
  /**
   * True while someone is `invited` and their latest invite email could not be delivered: it was refused
   * or it bounced. False while it is on its way, and from an API older than the field.
   */
  inviteFailed: z.boolean().default(false),
});
export type StaffUserView = z.infer<typeof staffUserView>;

/** Create a staff user; they start `invited` (feature 5.2 sends the invite and activates them). */
export const staffUserCreateRequest = z.object({
  name: z.string().min(1).max(255),
  email: z.string().email().max(255),
  phone: z.string().max(32).optional(),
});
export type StaffUserCreateRequest = z.infer<typeof staffUserCreateRequest>;

/**
 * Update a staff user's profile fields; an absent field is left unchanged, at least one required. The
 * email is what they sign in with (D-267): changing it signs them out everywhere, and an invited person
 * is sent their invite again, at the new address. A new email therefore needs the code of the authenticator app (D-447).
 */
export const staffUserUpdateRequest = z
  .object({
    name: z.string().trim().min(1).max(255).optional(),
    email: z.string().trim().email().max(255).optional(),
    phone: z.string().trim().max(32).nullable().optional(),
    mfaEnabled: z.boolean().optional(),
    code: authenticatorCode,
  })
  .refine(({ code: _code, ...changes }) => Object.values(changes).some((v) => v !== undefined), {
    message: "give a name, email, phone or mfaEnabled to change",
  });
export type StaffUserUpdateRequest = z.infer<typeof staffUserUpdateRequest>;

/**
 * Enable or disable a staff user. `invited`/`active` → `disabled`, `disabled` → `active`. Turning an account back on gives
 * its roles back, so it needs the code of the authenticator app (D-447); turning one off never waits for a code.
 */
export const staffUserStatusRequest = z.object({
  status: z.enum(["active", "disabled"]),
  code: authenticatorCode,
});
export type StaffUserStatusRequest = z.infer<typeof staffUserStatusRequest>;

/** Reset how a staff user signs in, with the code of the authenticator app of whoever does it (D-447). */
export const staffSignInResetRequest = z.object({ code: authenticatorCode }).default({});
export type StaffSignInResetRequest = z.infer<typeof staffSignInResetRequest>;

/** List query: newest-first keyset pagination (cursor is a prior user's uuid id) with a status filter. */
export const staffUserQuery = cursorQuery
  .extend({ cursor: uuid.optional() })
  .extend({ status: userStatus.optional() });
export type StaffUserQuery = z.infer<typeof staffUserQuery>;

export const staffUserPage = page(staffUserView);
export type StaffUserPage = z.infer<typeof staffUserPage>;
