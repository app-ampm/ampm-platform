import { UPLOAD_REFUSAL_MESSAGES } from "./upload-refusals";
import type { HotelFormFileRejection } from "./hotel-form-files";

/*
 * How the hotel form's file routes refuse (D-197 §3), beside the form's other refusals
 * (HOTEL_FORM_ERRORS). The API raises these exact messages and the page shows them; a refusal of the file's
 * content itself carries its reason's message (`hotelFormFileRejectionMessage`) on the `file` detail, as
 * every upload route's does (D-187 §3).
 */

/** The messages of the file routes' refusals, by the route that raises each and its status. */
export const HOTEL_FORM_FILE_ERRORS = {
  /** 409 (register): this slot, or this room's or venue's photos, already holds as many files as it takes. */
  slotFull:
    "This part of the form already has as many files as it takes. Remove one to add another.",
  /** 409 (register): the request holds as many photos as it takes. */
  photosFull: "This form already has as many photos as it takes. Remove one to add another.",
  /** 409 (register): the request holds as many documents as it takes. */
  documentsFull: "This form already has as many documents as it takes. Remove one to add another.",
  /** 409 (register): the request's retained bytes would pass its budget. */
  requestBytesFull: "This form has no room for more files. Ask AMPM if you need to send more.",
  /** 409 (register): the person's sent bytes would pass their budget. */
  personBytesFull: "You have sent as much as one person can. A colleague can send the rest.",
  /** 429 (register a replacement, remove): the request's removals or replacements for the day are used. */
  removalLimit: "Too many files were removed or replaced today. Please try again tomorrow.",
  /** 413 on `sizeBytes` (register): over the largest file the slot takes, in MB. */
  tooLarge: "This file is too large for this part of the form.",
  /** 503 (register): the server is short of space; nothing is reserved. */
  noSpace: "Files can't be received right now. Please try again later.",
  /** 409 (register): this file id was registered with another file; the page makes a new id. */
  idTaken: "This upload clashed with another. Please choose the file again.",
  /** 404 on `replacesFileId` (register): no kept file of this slot and row to replace. */
  nothingToReplace: "The file you are replacing is no longer on the form.",
  /** 409 (content): the file is not waiting for its bytes (kept, refused, removed or expired). */
  notWaiting: "This file is no longer waiting to be sent. Choose it again to send it.",
  /** 409 (content): the file's bytes are already being sent. */
  sending: "This file is already being sent. Please wait for it to finish.",
  /** 400 (content): the bytes sent are not the size registered. */
  sizeMismatch: "The file changed while it was being sent. Please choose it again.",
  /** 409 (update, remove): the file is not kept, so it has no caption and cannot be removed yet. */
  notKept: "This file has not been kept yet. Wait for it to finish, or choose it again.",
} as const;

/** The messages of the two rejections that are not a content check's: the scan, and a kind's cap. */
const OWN_REJECTION_MESSAGES = {
  infected: "The file failed the antivirus scan and was not stored",
  over_cap: "The file is larger than the limit for its type of file.",
} as const;

/**
 * What a person reads for a refused file, from its rejection reason: a content check's own message, or
 * the scan's or the cap's.
 *
 * @example
 * hotelFormFileRejectionMessage("word_document"); // "Word files are not accepted: save it as a PDF …"
 */
export function hotelFormFileRejectionMessage(rejection: HotelFormFileRejection): string {
  if (rejection === "infected" || rejection === "over_cap")
    return OWN_REJECTION_MESSAGES[rejection];
  return UPLOAD_REFUSAL_MESSAGES[rejection];
}
