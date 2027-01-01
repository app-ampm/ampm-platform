import {
  checkIdentityDraft,
  documentTypeMaxBytes,
  EMPTY_IDENTITY_DRAFT,
  indiaDay,
  isAppError,
  type IdentityDocumentRequest,
  type IdentityDraft,
  type RsvpHousehold,
} from "@ampm/core";

import type { FileFault } from "./identity-copy.en";
import { peopleOf } from "./people";
import type { RsvpCopy } from "./rsvp-copy";
import { EMPTY_DRAFT } from "./rsvp-draft";

/* An ID for the hotel (AC-10.9, D-393): who is asked for one, and what the page checks before it is sent. */

/** One grown-up who comes, and whether AMPM has their ID. */
export interface AskedPerson {
  readonly id: string;
  readonly name: string;
  readonly isReceived: boolean;
}

/**
 * Whose ID is asked for, in the household's order; nobody before the reply, or where the wedding needs none.
 *
 * @example
 * askedForIdentity(household).filter(({ isReceived }) => !isReceived);
 */
export function askedForIdentity(household: RsvpHousehold): readonly AskedPerson[] {
  const names = new Map(peopleOf(household, EMPTY_DRAFT).map(({ id, name }) => [id, name]));
  return (household.identity ?? []).flatMap(({ guestId: id, isReceived }) => {
    const name = names.get(id);
    return name === undefined ? [] : [{ id, name, isReceived }];
  });
}

/** The name the kinds of ID share as radios. */
export const IDENTITY_KIND = "rsvp-identity-kind";

/** An ID as it is filled in. It is held by the open page alone: nothing of it is kept in the tab. */
export interface IdentityForm extends IdentityDraft {
  /** Whose it is; empty until somebody is chosen. */
  readonly guestId: string;
  readonly file: File | null;
}

export const NO_IDENTITY: IdentityForm = { ...EMPTY_IDENTITY_DRAFT, guestId: "", file: null };

export type IdentityField = keyof IdentityForm;
export type IdentityErrors = Readonly<Partial<Record<IdentityField, string>>>;

/** What is wrong with the picture before it goes, as far as the page can tell. */
export function faultOf(file: Blob | null): FileFault | null {
  if (file === null) return "missing";
  return file.size > documentTypeMaxBytes("identity") ? "size" : null;
}

/**
 * Why the picture was refused, where the guest can send a better one; null when that was not it.
 *
 * @example
 * faultFrom(error); // "kind" for a spreadsheet
 */
export function faultFrom(error: unknown): FileFault | null {
  if (!isAppError(error)) return null;
  if (error.code === "unsupported_media_type") return "kind";
  if (error.code === "payload_too_large") return "size";
  const isOfFile = error.details?.some(({ path }) => path === "file") ?? false;
  return error.code === "validation_failed" && isOfFile ? "unread" : null;
}

/** One that is ready to go: whose, what it is, and its picture. */
interface ReadyIdentity {
  readonly body: { readonly guestId: string; readonly document: IdentityDocumentRequest };
  readonly file: File;
}

/** What the page sends of it, or every field that has to be put right first. */
export function readIdentity(
  form: IdentityForm,
  { identity: copy, said }: RsvpCopy,
): { readonly ready: ReadyIdentity | null; readonly errors: IdentityErrors } {
  const { guestId, file, ...draft } = form;
  const { document, faults } = checkIdentityDraft(draft, indiaDay(new Date()));
  const found = Object.entries(faults).map(([field, message]) => [field, said(message)]);
  const fault = faultOf(file);
  const errors: IdentityErrors = {
    ...(guestId === "" ? { guestId: copy.whoseMissing } : {}),
    ...Object.fromEntries(found),
    ...(fault ? { file: copy.faults[fault] } : {}),
  };
  const isReady = document !== null && file !== null && Object.keys(errors).length === 0;
  return { ready: isReady ? { body: { guestId, document }, file } : null, errors };
}
