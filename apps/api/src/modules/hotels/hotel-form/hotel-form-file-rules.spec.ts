import {
  HOTEL_FORM_FILE_ERRORS,
  hotelFormUploadLimits,
  type HotelFormFileRegistration,
} from "@ampm/core";
import { describe, expect, it } from "vitest";

import type { FileUsage } from "./hotel-form-file-budgets.repository.js";
import { budgetsOf, registerRefusal, removalRefusal } from "./hotel-form-file-rules.js";

/*
 * The hotel form's file budgets (D-197 §2), pure: what a register is refused for and in what order, how a
 * replacement takes its file's place but spends a removal, and how the draft answers the budgets.
 */

const MIB = 1024 * 1024;
const NOW = new Date("2026-12-15T10:00:00.000Z");
const LIMITS = hotelFormUploadLimits.parse({});
const OTHER_ID = "0192f1a0-0000-7000-8000-0000000000f2";

const NONE: FileUsage = {
  livePhotos: 0,
  liveDocuments: 0,
  retainedBytes: 0,
  removalsToday: 0,
  oldestRemovalToday: null,
  personBytes: 0,
};

function registration(over: Partial<HotelFormFileRegistration> = {}): HotelFormFileRegistration {
  return {
    id: "0192f1a0-0000-7000-8000-0000000000f1",
    slot: "photo_property",
    rowId: null,
    name: "lobby.jpg",
    sizeBytes: 2 * MIB,
    type: "image/jpeg",
    replacesFileId: null,
    ...over,
  };
}

const refused = (reg: HotelFormFileRegistration, usage: Partial<FileUsage> = {}, slotCount = 0) =>
  registerRefusal({
    registration: reg,
    usage: { ...NONE, ...usage },
    slotCount,
    limits: LIMITS,
    now: NOW,
  });

describe("registerRefusal", () => {
  it("lets a file in with room everywhere", () => {
    expect(refused(registration())).toBeNull();
  });

  it("refuses a file over its slot's largest with 413, naming the limit", () => {
    const error = refused(registration({ sizeBytes: 21 * MIB }));
    expect(error).toMatchObject({ code: "payload_too_large", status: 413 });
    expect(error?.message).toBe(`${HOTEL_FORM_FILE_ERRORS.tooLarge} The limit is 20 MB.`);
  });

  it("refuses a full slot, then full photos or documents, with 409", () => {
    expect(refused(registration(), {}, 20)?.message).toBe(HOTEL_FORM_FILE_ERRORS.slotFull);
    expect(refused(registration(), { livePhotos: 80 })?.message).toBe(
      HOTEL_FORM_FILE_ERRORS.photosFull,
    );
    const sheet = registration({ slot: "fact_sheet", type: "application/pdf" });
    expect(refused(sheet, { liveDocuments: 20, livePhotos: 80 })?.message).toBe(
      HOTEL_FORM_FILE_ERRORS.documentsFull,
    );
  });

  it("lets a replacement take its file's place, but not past the day's removals", () => {
    const replacement = registration({ replacesFileId: OTHER_ID });
    expect(refused(replacement, { livePhotos: 80 }, 20)).toBeNull();
    const oldest = new Date(NOW.getTime() - 60 * 60 * 1000);
    const error = refused(replacement, { removalsToday: 20, oldestRemovalToday: oldest });
    expect(error).toMatchObject({ code: "rate_limited", retryAfterSeconds: 23 * 60 * 60 });
  });

  it("refuses a file past the request's bytes, then past the person's", () => {
    expect(refused(registration(), { retainedBytes: 249 * MIB })?.message).toBe(
      HOTEL_FORM_FILE_ERRORS.requestBytesFull,
    );
    expect(refused(registration(), { personBytes: 149 * MIB })?.message).toBe(
      HOTEL_FORM_FILE_ERRORS.personBytesFull,
    );
  });
});

describe("removalRefusal and budgetsOf", () => {
  it("refuses a removal once the day's are used, and answers every budget", () => {
    expect(removalRefusal({ ...NONE, removalsToday: 19 }, LIMITS, NOW)).toBeNull();
    expect(removalRefusal({ ...NONE, removalsToday: 20 }, LIMITS, NOW)?.code).toBe("rate_limited");
    expect(budgetsOf({ ...NONE, livePhotos: 3, personBytes: 5 }, LIMITS)).toEqual({
      photos: { used: 3, max: 80 },
      documents: { used: 0, max: 20 },
      bytes: { used: 0, max: LIMITS.bytesPerRequest },
      removalsToday: { used: 0, max: 20 },
      yourBytes: { used: 5, max: LIMITS.bytesPerPerson },
    });
  });
});
