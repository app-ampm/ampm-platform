import { isAppError, type StaffUserUpdateRequest, type StaffUserView } from "@ampm/core";

/*
 * What inviting someone and correcting their details share (Admin-People): the three things we keep on a
 * colleague, what is wrong with them, and what an edit changes. No fetching.
 */

export interface StaffDraft {
  readonly name: string;
  readonly email: string;
  readonly phone: string;
}

export const EMPTY_STAFF_DRAFT: StaffDraft = { name: "", email: "", phone: "" };

export interface StaffDraftErrors {
  readonly name: string | undefined;
  readonly email: string | undefined;
}

/** A pragmatic check so the field catches an obvious typo; the server re-validates the address. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function staffDraftErrors(draft: StaffDraft): StaffDraftErrors {
  return {
    name: draft.name.trim() === "" ? "Enter their name" : undefined,
    email: EMAIL.test(draft.email.trim()) ? undefined : "Enter an email address that works",
  };
}

export function hasStaffDraftErrors(errors: StaffDraftErrors): boolean {
  return errors.name !== undefined || errors.email !== undefined;
}

export function staffDraftOf(user: StaffUserView): StaffDraft {
  return { name: user.name, email: user.email, phone: user.phone ?? "" };
}

/** Only what the edit changed, for the server; null when it changed nothing. An emptied phone clears it. */
export function staffUpdateOf(
  draft: StaffDraft,
  user: StaffUserView,
): StaffUserUpdateRequest | null {
  const name = draft.name.trim();
  const email = draft.email.trim();
  const phone = draft.phone.trim() || null;
  const update = {
    ...(name !== user.name ? { name } : {}),
    ...(email !== user.email ? { email } : {}),
    ...(phone !== user.phone ? { phone } : {}),
  };
  return Object.keys(update).length > 0 ? update : null;
}

/** Whether the draft has them sign in with another email than now. */
export const hasNewEmail = (draft: StaffDraft, user: StaffUserView): boolean =>
  draft.email.trim() !== user.email;

/** What went wrong when the server refused: an email in use is named, the rest is said as `otherwise`. */
export function staffSaveErrorTitle(error: unknown, otherwise: string): string {
  return isAppError(error) && error.code === "conflict"
    ? "Someone already uses that email"
    : otherwise;
}

/** What changing the email does to this person, said under the field. */
export function emailHelp(status: StaffUserView["status"], isSelf: boolean): string {
  if (isSelf) return "You sign in with this. Changing it signs you out everywhere.";
  if (status === "invited") return "Changing it sends their invite again, to the new address.";
  return status === "disabled"
    ? "They sign in with this."
    : "They sign in with this. Changing it signs them out everywhere, and we email them to say so.";
}
