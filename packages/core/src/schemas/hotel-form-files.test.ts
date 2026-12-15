import { describe, expect, it } from "vitest";

import { canonicalJson } from "../canonical-json";
import {
  HOTEL_FORM_FILE_SLOT_RULES,
  hotelFormFileRegisterRequest,
  hotelFormFileUpdateRequest,
  hotelFormSlotKinds,
  hotelFormSlotMaxBytes,
  isHotelFormPhotoSlot,
} from "./hotel-form-files";
import {
  hotelFormRevisionAnswersOf,
  hotelFormRevisionHashInput,
  type HotelFormRevisionFile,
} from "./hotel-form-revision";

/*
 * The hotel form's files (D-197): what each slot takes, how a register and a change are read, and what a
 * revision's hash covers once it lists files.
 */

const MIB = 1024 * 1024;
const ID = "0192F1A0-0000-7000-8000-0000000000F1";
const ROW = "0192f1a0-0000-7000-8000-0000000000a1";

const register = (over: Record<string, unknown> = {}) => ({
  id: ID,
  slot: "fact_sheet",
  rowId: null,
  name: "fact-sheet.pdf",
  sizeBytes: 4096,
  type: "application/pdf",
  replacesFileId: null,
  ...over,
});

describe("the slots", () => {
  it("keep documents by their document type's kinds and photos as JPEG, PNG or WebP up to 20 MiB", () => {
    expect(hotelFormSlotKinds("floor_plan")).toEqual(["pdf", "jpeg", "png"]);
    expect(hotelFormSlotKinds("photo_room")).toEqual(["jpeg", "png", "webp"]);
    expect(hotelFormSlotMaxBytes("photo_property")).toBe(20 * MIB);
    expect(hotelFormSlotMaxBytes("fact_sheet")).toBe(25 * MIB);
    expect(isHotelFormPhotoSlot("photo_dining")).toBe(true);
    expect(isHotelFormPhotoSlot("food_menu")).toBe(false);
    expect(HOTEL_FORM_FILE_SLOT_RULES.photo_room).toMatchObject({ maxLive: 6, perRow: true });
  });
});

describe("hotelFormFileRegisterRequest", () => {
  it("reads a register, lower-casing the ids the page made", () => {
    expect(hotelFormFileRegisterRequest.parse(register({ replacesFileId: ID }))).toMatchObject({
      id: ID.toLowerCase(),
      replacesFileId: ID.toLowerCase(),
    });
  });

  it("needs a row for a room's or a venue's photos, and only for those", () => {
    expect(hotelFormFileRegisterRequest.safeParse(register({ rowId: ROW })).success).toBe(false);
    const roomPhoto = register({ slot: "photo_room", name: "room.jpg", type: "image/jpeg" });
    expect(hotelFormFileRegisterRequest.safeParse(roomPhoto).success).toBe(false);
    expect(hotelFormFileRegisterRequest.safeParse({ ...roomPhoto, rowId: ROW }).success).toBe(true);
  });

  it("refuses a name with control characters, an empty file and an unknown key", () => {
    expect(hotelFormFileRegisterRequest.safeParse(register({ name: "a\u0000.pdf" })).success).toBe(
      false,
    );
    expect(hotelFormFileRegisterRequest.safeParse(register({ sizeBytes: 0 })).success).toBe(false);
    expect(hotelFormFileRegisterRequest.safeParse(register({ storageKey: "x" })).success).toBe(
      false,
    );
  });
});

describe("hotelFormFileUpdateRequest", () => {
  it("needs a caption or a row, and takes a null caption as clearing it", () => {
    expect(hotelFormFileUpdateRequest.safeParse({}).success).toBe(false);
    expect(hotelFormFileUpdateRequest.parse({ caption: null })).toEqual({ caption: null });
    expect(hotelFormFileUpdateRequest.parse({ rowId: ROW })).toEqual({ rowId: ROW });
  });
});

describe("hotelFormRevisionHashInput", () => {
  const answers = hotelFormRevisionAnswersOf({
    property: { schemaVersion: 1, noChanges: false, answers: { name: "Synthetic Lake Palace" } },
  });
  const file = (id: string): HotelFormRevisionFile => ({
    id,
    slot: "fact_sheet",
    rowId: null,
    kind: "pdf",
    sizeBytes: 4096,
    sha256: "a".repeat(64),
    caption: null,
  });

  it("is the answers alone without files, as before Slice 9, and covers the files by id once listed", () => {
    expect(hotelFormRevisionHashInput(answers, [])).toBe(answers);
    const a = file("0192f1a0-0000-7000-8000-0000000000f1");
    const b = file("0192f1a0-0000-7000-8000-0000000000f2");
    const forward = canonicalJson(hotelFormRevisionHashInput(answers, [a, b]));
    expect(canonicalJson(hotelFormRevisionHashInput(answers, [b, a]))).toBe(forward);
    expect(forward).not.toBe(canonicalJson(answers));
  });
});
