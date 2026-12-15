import { HOTEL_FORM_FILE_COPY, type HotelFormFileView } from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import { downscaledSize } from "./downscale";
import { fileItemsOf, roomLeftIn, type FileItemHandlers } from "./file-items";
import type { LocalUpload } from "./file-uploads";
import { earlyRefusalOf } from "./upload-refusal";

/* One upload field's files (D-197): the draft's and this page's, merged; the room left; early refusals. */

const COPY = HOTEL_FORM_FILE_COPY;
const ROW = "0192f3a0-7d3e-4b1a-9c2f-000000000001";
const MIB = 1024 * 1024;

const draftFile = (overrides: Partial<HotelFormFileView>): HotelFormFileView => ({
  id: "0192f3a0-0000-4000-8000-000000000001",
  slot: "fact_sheet",
  rowId: null,
  name: "fact-sheet.pdf",
  caption: null,
  status: "stored",
  rejection: null,
  sizeBytes: 2_516_582,
  kind: "pdf",
  uploadedBy: "Asha Rao",
  isYours: true,
  registeredAt: "2026-12-15T10:00:00.000Z",
  storedAt: "2026-12-15T10:00:01.000Z",
  replacesFileId: null,
  thumbnailUrl: null,
  ...overrides,
});

const upload = (overrides: Partial<LocalUpload>): LocalUpload => ({
  id: "0192f3a0-0000-4000-8000-000000000009",
  slot: "fact_sheet",
  rowId: null,
  name: "capacity.pptx",
  sizeBytes: 1000,
  replacesFileId: null,
  phase: "sending",
  sent: 250,
  message: null,
  canRetry: false,
  retryAt: null,
  previewUrl: null,
  ...overrides,
});

const handlers = (): FileItemHandlers => ({
  accept: ".pdf",
  remove: vi.fn(),
  replace: vi.fn(),
  retry: vi.fn(),
  dismiss: vi.fn(),
  caption: () => null,
  mediaUrl: (url) => (url === null ? null : `https://api.example.test${url}`),
});

const FACT_SHEET = { slot: "fact_sheet", rowId: null } as const;

describe("fileItemsOf", () => {
  it("lists a kept file with its size and kind, Replace and Remove named after it", () => {
    const [item] = fileItemsOf(FACT_SHEET, [draftFile({})], [], handlers());
    expect(item).toMatchObject({ detail: "2.4 MB · PDF", state: "kept", stateText: "Kept" });
    expect(item?.actions.map((action) => action.label)).toEqual([
      COPY.replaceNamed("fact-sheet.pdf"),
      COPY.removeNamed("fact-sheet.pdf"),
    ]);
  });

  it("names who sent a colleague's file, and resolves a photo's thumbnail against the API", () => {
    const photo = draftFile({
      slot: "photo_property",
      isYours: false,
      kind: "jpeg",
      thumbnailUrl: "/media/blob?sig=1",
    });
    const [item] = fileItemsOf({ slot: "photo_property", rowId: null }, [photo], [], handlers());
    expect(item?.detail).toBe("2.4 MB · JPEG · Sent by Asha Rao");
    expect(item?.thumbnailUrl).toBe("https://api.example.test/media/blob?sig=1");
  });

  it("keeps each field to its own slot and row", () => {
    const files = [
      draftFile({ id: "a", slot: "photo_room", rowId: ROW }),
      draftFile({ id: "b", slot: "photo_room", rowId: "0192f3a0-7d3e-4b1a-9c2f-000000000002" }),
      draftFile({ id: "c" }),
    ];
    const items = fileItemsOf({ slot: "photo_room", rowId: ROW }, files, [], handlers());
    expect(items.map((item) => item.key)).toEqual(["a"]);
  });

  it("shows a file chosen here with its progress in place of its registration in the draft", () => {
    const sending = upload({});
    const registered = draftFile({ id: sending.id, status: "registered", storedAt: null });
    const items = fileItemsOf(FACT_SHEET, [registered], [sending], handlers());
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ state: "sending", stateText: "Sending 25%", progress: 0.25 });
  });

  it("leaves out a refusal from before this page, and says a file not finished is not", () => {
    const files = [
      draftFile({ id: "r", status: "rejected", rejection: "macros", storedAt: null }),
      draftFile({ id: "u", status: "registered", storedAt: null, isYours: false }),
    ];
    const items = fileItemsOf(FACT_SHEET, files, [], handlers());
    expect(items.map((item) => item.key)).toEqual(["u"]);
    expect(items[0]).toMatchObject({ state: "unfinished", message: COPY.unfinishedTheirs });
    expect(items[0]?.actions).toEqual([]);
  });

  it("offers Try again only where sending again may go through, and Dismiss on any refusal", () => {
    const early = upload({ phase: "refused", message: "This field takes PDF.", canRetry: false });
    const busy = upload({ id: "w", phase: "waiting", message: COPY.waitingNote(30) });
    const items = fileItemsOf(FACT_SHEET, [], [early, busy], handlers());
    expect(items[0]?.actions.map((action) => action.text)).toEqual([COPY.dismiss]);
    expect(items[1]?.actions.map((action) => action.text)).toEqual([COPY.retry]);
  });
});

describe("roomLeftIn", () => {
  it("counts kept and registered files and those on their way, but not a refusal or a replacement", () => {
    const files = [draftFile({ id: "a" })];
    const chosen = [
      upload({ id: "b" }),
      upload({ id: "c", phase: "refused" }),
      upload({ id: "d", replacesFileId: "a" }),
    ];
    expect(roomLeftIn(FACT_SHEET, files, chosen)).toBe(0);
    expect(roomLeftIn(FACT_SHEET, files, [])).toBe(1);
    expect(roomLeftIn({ slot: "floor_plan", rowId: null }, files, chosen)).toBe(10);
  });
});

describe("earlyRefusalOf", () => {
  it("refuses a kind the field does not take, and a file over its kind's cap there", () => {
    const xlsx = { name: "rates.xlsx", type: "", size: 1000 };
    expect(earlyRefusalOf("fact_sheet", xlsx)).toBe("This field takes PDF or PowerPoint.");
    expect(earlyRefusalOf("food_menu", xlsx)).toBeNull();
    const bigSheet = { name: "rates.xlsx", type: "", size: 11 * MIB };
    expect(earlyRefusalOf("food_menu", bigSheet)).toBe(COPY.tooLarge("10 MB"));
  });

  it("lets a file of a kind it cannot tell go to the API, which says what to do", () => {
    expect(earlyRefusalOf("food_menu", { name: "menu.docx", type: "", size: 1000 })).toBeNull();
  });
});

describe("downscaledSize", () => {
  it("brings the longest side to 2,560 px, never enlarging", () => {
    expect(downscaledSize(5000, 2500)).toEqual({ width: 2560, height: 1280 });
    expect(downscaledSize(3000, 4000)).toEqual({ width: 1920, height: 2560 });
    expect(downscaledSize(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
