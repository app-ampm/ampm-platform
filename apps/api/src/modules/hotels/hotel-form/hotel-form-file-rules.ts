import {
  AppError,
  HOTEL_FORM_FILE_ERRORS,
  HOTEL_FORM_FILE_SLOT_RULES,
  hotelFormSlotMaxBytes,
  isHotelFormPhotoSlot,
  type HotelFormFileBudgets,
  type HotelFormFileRegistration,
  type HotelFormUploadLimits,
} from "@ampm/core";

import type { FileRow } from "./hotel-form-files.repository.js";
import type { FileUsage } from "./hotel-form-file-budgets.repository.js";

/*
 * The hotel form's file budgets (D-197 §2; plan §4.5 "Budgets"), pure: what a register is refused for,
 * given what the request's files use now, and how the draft answers the budgets. A replacement takes the
 * place of the file it replaces, so it needs no free place in its slot or among the request's photos or
 * documents, but it counts as one of the day's removals, and its bytes count like any file's.
 */

const DAY_SECONDS = 24 * 60 * 60;

/** What a register is checked against: the request's usage, its slot's live files, and the limits. */
export interface RegisterCheck {
  readonly registration: HotelFormFileRegistration;
  readonly usage: FileUsage;
  readonly slotCount: number;
  readonly limits: HotelFormUploadLimits;
  readonly now: Date;
}

/**
 * Why a register is refused, or null: the size, then the slot's places, the request's photos or
 * documents, the day's removals (a replacement), the request's bytes, then the person's bytes.
 *
 * @example
 * const refusal = registerRefusal({ registration, usage, slotCount, limits, now });
 * if (refusal) throw refusal;
 */
export function registerRefusal(check: RegisterCheck): AppError | null {
  const { registration, usage, slotCount, limits } = check;
  const maxBytes = hotelFormSlotMaxBytes(registration.slot);
  if (registration.sizeBytes > maxBytes) return tooLarge(maxBytes);
  const isReplacement = registration.replacesFileId !== null;
  const added = isReplacement ? 0 : 1;
  if (slotCount + added > HOTEL_FORM_FILE_SLOT_RULES[registration.slot].maxLive) {
    return conflict(HOTEL_FORM_FILE_ERRORS.slotFull);
  }
  if (isHotelFormPhotoSlot(registration.slot)) {
    if (usage.livePhotos + added > limits.photosPerRequest) {
      return conflict(HOTEL_FORM_FILE_ERRORS.photosFull);
    }
  } else if (usage.liveDocuments + added > limits.documentsPerRequest) {
    return conflict(HOTEL_FORM_FILE_ERRORS.documentsFull);
  }
  if (isReplacement && usage.removalsToday >= limits.removalsPerDay) {
    return removalLimit(usage, check.now);
  }
  if (usage.retainedBytes + registration.sizeBytes > limits.bytesPerRequest) {
    return conflict(HOTEL_FORM_FILE_ERRORS.requestBytesFull);
  }
  if (usage.personBytes + registration.sizeBytes > limits.bytesPerPerson) {
    return conflict(HOTEL_FORM_FILE_ERRORS.personBytesFull);
  }
  return null;
}

/**
 * 429 `removalLimit` when the day's removals are used, with the seconds until the oldest leaves the day;
 * null while a removal is left.
 *
 * @example
 * const refusal = removalRefusal(usage, limits, now);
 */
export function removalRefusal(
  usage: FileUsage,
  limits: HotelFormUploadLimits,
  now: Date,
): AppError | null {
  return usage.removalsToday >= limits.removalsPerDay ? removalLimit(usage, now) : null;
}

/** The budgets as the draft answers them. */
export function budgetsOf(usage: FileUsage, limits: HotelFormUploadLimits): HotelFormFileBudgets {
  return {
    photos: { used: usage.livePhotos, max: limits.photosPerRequest },
    documents: { used: usage.liveDocuments, max: limits.documentsPerRequest },
    bytes: { used: usage.retainedBytes, max: limits.bytesPerRequest },
    removalsToday: { used: usage.removalsToday, max: limits.removalsPerDay },
    yourBytes: { used: usage.personBytes, max: limits.bytesPerPerson },
  };
}

function conflict(message: string): AppError {
  return new AppError("conflict", message);
}

function tooLarge(maxBytes: number): AppError {
  const mebibytes = Math.floor(maxBytes / (1024 * 1024));
  const message = `${HOTEL_FORM_FILE_ERRORS.tooLarge} The limit is ${mebibytes} MB.`;
  return new AppError("payload_too_large", message, [{ path: "sizeBytes", message }]);
}

function removalLimit(usage: FileUsage, now: Date): AppError {
  const oldest = usage.oldestRemovalToday?.getTime() ?? now.getTime();
  const seconds = Math.ceil((oldest - now.getTime()) / 1000) + DAY_SECONDS;
  return new AppError(
    "rate_limited",
    HOTEL_FORM_FILE_ERRORS.removalLimit,
    undefined,
    undefined,
    Math.min(DAY_SECONDS, Math.max(1, seconds)),
  );
}

/**
 * Whether a register repeats one already made (D-197 §3): the same person declaring the same file in the
 * same place, as a retry after a lost answer does. A repeat answers the file as it stands; any other use
 * of a taken id is refused.
 *
 * @example
 * if (earlier && isRepeatedRegistration(earlier, registration, session.personId)) return earlier;
 */
export function isRepeatedRegistration(
  earlier: FileRow,
  registration: HotelFormFileRegistration,
  personId: string,
): boolean {
  return (
    earlier.uploadedByPersonId === personId &&
    earlier.slot === registration.slot &&
    earlier.rowId === registration.rowId &&
    earlier.originalName === registration.name &&
    earlier.declaredSizeBytes === registration.sizeBytes &&
    earlier.declaredType === registration.type &&
    earlier.replacesFileId === registration.replacesFileId
  );
}
