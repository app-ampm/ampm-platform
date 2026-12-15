import { describe, expect, it } from "vitest";

import type { HotelFormFileView } from "../schemas/hotel-form-files.js";
import { HOTEL_FORM_SLOT_SECTION, fileLinesOf } from "./file-lines.js";
import { HOTEL_FORM_FILE_SLOT_NAMES, hotelFormSlotTakes } from "./file-copy.js";

/* The hotel form's kept files read back beside a section's answers (D-197). Synthetic data only. */

const file = (overrides: Partial<HotelFormFileView>): HotelFormFileView => ({
  id: "0192f3a0-0000-4000-8000-000000000001",
  slot: "food_menu",
  rowId: null,
  name: "menu.pdf",
  caption: null,
  status: "stored",
  rejection: null,
  sizeBytes: 1000,
  kind: "pdf",
  uploadedBy: "Asha Rao",
  isYours: true,
  registeredAt: "2026-12-15T10:00:00.000Z",
  storedAt: "2026-12-15T10:00:01.000Z",
  replacesFileId: null,
  thumbnailUrl: null,
  ...overrides,
});

describe("fileLinesOf", () => {
  it("lists a section's kept documents by name and counts its photos, in the form's order", () => {
    const files = [
      file({ slot: "photo_dining", name: "bar.jpg", kind: "jpeg" }),
      file({}),
      file({ name: "rates.xlsx", kind: "xlsx" }),
      file({ slot: "photo_dining", name: "terrace.jpg", kind: "jpeg" }),
      file({ slot: "fact_sheet", name: "fact-sheet.pdf" }),
    ];
    expect(fileLinesOf("food_beverage", files)).toEqual([
      { label: "Food menu", value: "menu.pdf; rates.xlsx" },
      { label: "Photos of dining", value: "2 photos" },
    ]);
  });

  it("leaves out files not kept, and gathers every row's photos into one line", () => {
    const files = [
      file({ slot: "photo_room", rowId: "0192f3a0-0000-4000-8000-0000000000a1", kind: "jpeg" }),
      file({ slot: "photo_room", status: "registered", storedAt: null }),
      file({ slot: "photo_room", status: "rejected", rejection: "macros" }),
    ];
    expect(fileLinesOf("rooms", files)).toEqual([
      { label: "Photos of room categories", value: "1 photo" },
    ]);
    expect(fileLinesOf("contact", files)).toEqual([]);
  });

  it("puts every slot in a section, and words what each slot takes from its rules", () => {
    expect(Object.keys(HOTEL_FORM_SLOT_SECTION).sort()).toEqual(
      Object.keys(HOTEL_FORM_FILE_SLOT_NAMES).sort(),
    );
    expect(hotelFormSlotTakes("fact_sheet")).toBe(
      "Your fact sheet, and a capacity chart if you have one. PDF up to 20 MB, or PowerPoint up to 25 MB. Up to 2 files.",
    );
    expect(hotelFormSlotTakes("photo_room")).toBe(
      "JPEG, PNG or WebP up to 20 MB. Up to 6 photos for each. Large photos are made smaller on this device before they are sent.",
    );
  });
});
