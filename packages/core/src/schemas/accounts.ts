import { z } from "zod";

import { COUPLE_PERSON_NAME_MAX } from "../couple.js";
import { cursorQuery, isoDateTime, page, uuid } from "./common.js";
import { indianPhone } from "./leads.js";

/*
 * Contracts for client accounts and their contacts (Module B CRM, feature 8.2): the Convert action
 * (TW-11, AC-01.8) that turns a lead into a `client_accounts` row with a primary contact and a portal
 * invite, plus the staff read views. Billing fields are RESTRICTED-BANK and `internal_notes` is
 * RESTRICTED-NOTES (field-matrix §4): neither is ever serialised to a client. Per security.md there is
 * one response model per audience, so the client view is a separate, narrower schema — never a flag
 * that hides a field. Convert does not set billing (Finance adds it later through its own path).
 */

export const clientAccountStatus = z.enum(["prospect", "active", "suspended", "closed"]);
export type ClientAccountStatus = z.infer<typeof clientAccountStatus>;

const accountName = z.string().trim().min(1).max(255);
const coupleNames = z.string().trim().max(255);
const partnerName = z.string().trim().max(COUPLE_PERSON_NAME_MAX);
const fatherName = z.string().trim().max(255);
const preferredLocations = z.string().trim().max(10_000);
const contactName = z.string().trim().min(1).max(255);
const relation = z.string().trim().min(1).max(255);
const contactEmail = z.string().trim().toLowerCase().email().max(255);
const internalNotes = z.string().trim().max(10_000);

/** An optional text field an edit may clear: null clears it, and so does an emptied box (""). */
function clearable(field: z.ZodString) {
  return field.nullish().transform((value) => (value === "" ? null : value));
}

/**
 * The Convert action (TW-11, AC-01.8): Sales turns a lead into a client account and invites the primary
 * contact to the portal. The contact email is required because the invite is delivered by email
 * (AUTH-02); every other field defaults from the lead in the service, so the minimal body is just the
 * contact's email. No account is ever created except through this action (WHY §4).
 */
export const leadConvertRequest = z.object({
  /** Couple or family name for the account; defaults to the lead's name when omitted. */
  accountName: accountName.optional(),
  coupleNames: coupleNames.optional(),
  /**
   * The couple, when Sales knows them at conversion. With both names the account is named after them
   * ("Priya & Arjun") whatever `accountName` and `coupleNames` say, as an edit in the hub would (D-158).
   */
  brideName: partnerName.optional(),
  brideFatherName: fatherName.optional(),
  groomName: partnerName.optional(),
  groomFatherName: fatherName.optional(),
  preferredLocations: preferredLocations.optional(),
  primaryContact: z.object({
    name: contactName.optional(),
    relation: relation.optional(),
    email: contactEmail,
    phone: indianPhone.optional(),
    isDecisionMaker: z.boolean().default(true),
  }),
});
export type LeadConvertRequest = z.infer<typeof leadConvertRequest>;

/** A contact on a client account (staff view; every account_contacts field is CLIENT-class). */
export const accountContactView = z.object({
  id: uuid,
  accountId: uuid,
  name: z.string(),
  relation: z.string(),
  phone: z.string().nullable(),
  email: z.string().nullable(),
  isDecisionMaker: z.boolean(),
  userId: uuid.nullable(),
  createdAt: isoDateTime,
});
export type AccountContactView = z.infer<typeof accountContactView>;

/**
 * A client account as staff see it (SA/SM/HT/PM). `internalNotes` is RESTRICTED-NOTES — staff with CRM
 * access only, never a client. Billing fields (RESTRICTED-BANK) are not in this operational view; a
 * Finance-facing billing model lands with the finance work.
 */
export const accountView = z.object({
  id: uuid,
  name: z.string(),
  coupleNames: z.string().nullable(),
  /** The couple (CLIENT-class): once both the bride's and groom's names are given they name the client. */
  brideName: z.string().nullable(),
  brideFatherName: z.string().nullable(),
  groomName: z.string().nullable(),
  groomFatherName: z.string().nullable(),
  preferredLocations: z.string().nullable(),
  status: clientAccountStatus,
  isDemo: z.boolean(),
  leadId: uuid.nullable(),
  primaryContactUserId: uuid.nullable(),
  internalNotes: z.string().nullable(),
  /** When and why SA or FA suspended the account (INTERNAL, D-215); null while it is not suspended. */
  suspendedAt: isoDateTime.nullable(),
  suspendReason: z.string().nullable(),
  createdAt: isoDateTime,
  updatedAt: isoDateTime,
});
export type AccountView = z.infer<typeof accountView>;

/** Suspending a client account takes a reason (Flow 12, D-215); staff only. */
export const accountSuspendRequest = z.object({
  reason: z.string().trim().min(3).max(255),
});
export type AccountSuspendRequest = z.infer<typeof accountSuspendRequest>;

/**
 * Where a client account stands, for those who may pause it (the Super Admin and Finance, D-267): its
 * name and status, and since when and why it is paused. Finance may not read the account itself, so
 * pausing one and restoring it answer with this and never with the couple, the contacts or the notes.
 */
export const accountStandingView = z.object({
  id: uuid,
  name: z.string(),
  status: clientAccountStatus,
  /** A demo is ended from its lead, never paused. */
  isDemo: z.boolean(),
  suspendedAt: isoDateTime.nullable(),
  suspendReason: z.string().nullable(),
});
export type AccountStandingView = z.infer<typeof accountStandingView>;

/** A client account plus its contacts (account detail, TW-11). */
export const accountDetailView = accountView.extend({
  contacts: z.array(accountContactView),
});
export type AccountDetailView = z.infer<typeof accountDetailView>;

/**
 * A client account as the account's own client sees it (CP-01, when the portal lands). Excludes every
 * INTERNAL and RESTRICTED field — no billing, no internal_notes, no lead link, no demo flag — and is
 * strict, so a stray restricted field fails the schema (AC-12.3). No route serialises this yet; it
 * pins the contract that the portal will use.
 */
export const accountClientView = z
  .object({
    id: uuid,
    name: z.string(),
    coupleNames: z.string().nullable(),
    preferredLocations: z.string().nullable(),
    status: clientAccountStatus,
  })
  .strict();
export type AccountClientView = z.infer<typeof accountClientView>;

/**
 * The result of a convert (AC-01.8): the account, its primary contact, and how the contact reaches the
 * portal. A lead with a live demo carries it over (`demoCarriedOver`, D-208): the demo login becomes the
 * client login, still signed in by the same mobile, so no invite is sent and `inviteQueued` is false.
 * Otherwise the invite token is minted in the convert transaction and the notification is best-effort
 * after commit, so `inviteQueued=false` means "account created, re-send the invite".
 */
export const leadConvertResponse = z.object({
  account: accountView,
  primaryContact: accountContactView,
  inviteQueued: z.boolean(),
  demoCarriedOver: z.boolean(),
});
export type LeadConvertResponse = z.infer<typeof leadConvertResponse>;

/** List/filter client accounts (cursor-paginated by account id); `q` searches the name, `status`
 *  filters. The cursor is a UUID (the previous page's last id), validated at the edge so a malformed
 *  cursor is a 400, not a Postgres uuid-cast 500. */
export const accountListQuery = cursorQuery.extend({
  cursor: uuid.optional(),
  status: clientAccountStatus.optional(),
  q: z.string().trim().max(255).optional(),
});
export type AccountListQuery = z.infer<typeof accountListQuery>;

export const accountPage = page(accountView);
export type AccountPage = z.infer<typeof accountPage>;

// --- Account management (TW-13: the client hub) -----------------------------------------------------

/**
 * Edit an account's own details from the client hub (TW-13 Overview, Notes): the name and the wedding
 * facts SM/SA may edit (field-matrix §4), plus the RESTRICTED-NOTES internal notes. Status, the demo
 * flag, the lead link and the billing fields are not here: status changes carry sign-in effects
 * (suspended refuses sign-in) and billing is Finance's own path. A nullable field is cleared with null;
 * an empty string clears it too (an emptied text box).
 *
 * The couple: the bride and groom with each one's father. An edit that leaves both the bride's and the
 * groom's names given renames the client after them ("Priya & Arjun": its name and couple names, which
 * then follow the couple rather than any `name` or `coupleNames` the same edit sends).
 */
export const accountUpdateRequest = z
  .object({
    name: accountName.optional(),
    coupleNames: clearable(coupleNames),
    brideName: clearable(partnerName),
    brideFatherName: clearable(fatherName),
    groomName: clearable(partnerName),
    groomFatherName: clearable(fatherName),
    preferredLocations: clearable(preferredLocations),
    internalNotes: clearable(internalNotes),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Give at least one field to change",
  });
export type AccountUpdateRequest = z.infer<typeof accountUpdateRequest>;

/**
 * Add a contact to an account (TW-13 Overview: "family contacts with decision-maker flags"). `invite`
 * also creates the contact's portal login and sends the invite, as Convert does for the primary
 * contact (AUTH-02); the invite is delivered by email, so it needs one.
 */
export const accountContactCreateRequest = z
  .object({
    name: contactName,
    relation,
    email: contactEmail.optional(),
    phone: indianPhone.optional(),
    isDecisionMaker: z.boolean().default(false),
    invite: z.boolean().default(false),
  })
  .refine((value) => !value.invite || value.email !== undefined, {
    message: "Give an email to send the portal invite to",
    path: ["email"],
  });
export type AccountContactCreateRequest = z.infer<typeof accountContactCreateRequest>;

/**
 * Edit a contact. A contact with a portal login (`userId` set) keeps the email it signs in with: the
 * service refuses an email change for it, because the login's email lives on `users` and changing it is
 * an identity flow, not a CRM edit.
 */
export const accountContactUpdateRequest = z
  .object({
    name: contactName.optional(),
    relation: relation.optional(),
    email: contactEmail.nullish(),
    phone: indianPhone.nullish(),
    isDecisionMaker: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Give at least one field to change",
  });
export type AccountContactUpdateRequest = z.infer<typeof accountContactUpdateRequest>;

/**
 * The result of adding or inviting a contact: the contact as it now stands and whether a portal invite
 * went out. As with Convert, the login and its token commit with the contact; delivery is best-effort
 * after commit, so `inviteQueued=false` with a `userId` set means "login created, re-send the invite".
 */
export const accountContactResult = z.object({
  contact: accountContactView,
  inviteQueued: z.boolean(),
});
export type AccountContactResult = z.infer<typeof accountContactResult>;

/**
 * A fresh activation link for a contact whose portal login is still `invited`, handed to staff instead
 * of emailed. Test builds only: the API serves it under the local identity provider outside production
 * (the dev sign-in gate) and is a 404 everywhere else, because a build without a real email provider
 * cannot deliver the invite. Getting a link retires the invite's earlier links (one live invite per
 * login), so only the newest works.
 */
export const accountContactInviteLink = z.object({
  activationUrl: z.string().url(),
});
export type AccountContactInviteLink = z.infer<typeof accountContactInviteLink>;

/** The result of removing a contact: its id (the contact is soft-deleted, never erased). */
export const accountContactRemovedResponse = z.object({ id: uuid });
export type AccountContactRemovedResponse = z.infer<typeof accountContactRemovedResponse>;
