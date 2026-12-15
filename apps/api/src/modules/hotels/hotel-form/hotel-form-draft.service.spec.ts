import {
  HOTEL_CUISINE_OTHER,
  HOTEL_FACILITY_OPTIONS,
  HOTEL_FACILITY_OTHER,
  HOTEL_FORM_CAPS,
  hotelFormDraftView,
  hotelFormSessionRefusalOf,
} from "@ampm/core";
import { describe, expect, it, vi } from "vitest";

import type { AppLogger } from "../../../common/logger.service.js";
import type { ConfigService } from "../../admin/config/config.service.js";
import { refusalOf } from "../testing/hotel-form-fixtures.js";
import {
  FORM_COLLEAGUE_ID,
  FORM_EARLIER,
  FORM_LATER,
  FORM_NOW,
  FORM_PERSON_ID,
  FORM_REFERENCE,
  FORM_REQUEST_ID,
  formSession,
  formSubmission,
  formSubmissions,
  sectionRow,
  submittedRequest,
} from "../testing/hotel-form-draft-fixtures.js";
import type { MediaService } from "../../media/media.service.js";
import type { HotelFormFileBudgetsRepository } from "./hotel-form-file-budgets.repository.js";
import { HotelFormDraft } from "./hotel-form-draft.service.js";
import {
  DOC_ID,
  FILE_A,
  FILE_B,
  formFile,
  MEDIA_ID,
  NO_USAGE,
  UPLOAD_LIMITS,
} from "../testing/hotel-form-file-fixtures.js";
import type { FileRow, HotelFormFilesRepository } from "./hotel-form-files.repository.js";
import type { ContributorRow, HotelFormPeopleRepository } from "./hotel-form-people.repository.js";
import type { HotelFormSectionsRepository, SectionRow } from "./hotel-form-sections.repository.js";
import type { FormSubmission } from "./hotel-form-submissions.repository.js";

/*
 * `GET /hotel-form/draft` (D-190 §3) with fakes: every section, saved or not, with its version,
 * completeness, No changes and last editor; the request's reference, kind, status and state, label, note
 * and who submitted; the people helping by name and designation; the caps; the cuisine and facility
 * choices. Nothing from the catalogue. Synthetic data only.
 */

const CUISINES = ["Indian", "Continental"];

const PEOPLE: readonly ContributorRow[] = [
  {
    id: FORM_PERSON_ID,
    fullName: "Synthetic Person",
    designation: "General Manager",
    isNamed: true,
  },
  {
    id: FORM_COLLEAGUE_ID,
    fullName: "Synthetic Colleague",
    designation: "Sales Manager",
    isNamed: true,
  },
];

function build(
  options: {
    readonly request?: FormSubmission | null;
    readonly rows?: SectionRow[];
    readonly people?: readonly ContributorRow[];
    readonly files?: FileRow[];
  } = {},
) {
  const submissions = formSubmissions(
    options.request === undefined ? formSubmission() : options.request,
  );
  const list = vi.fn(async () => options.rows ?? []);
  const contributors = vi.fn(async () => options.people ?? PEOPLE);
  const get = vi.fn(async (key: string) =>
    key === "hotel_form.upload_limits" ? UPLOAD_LIMITS : { options: CUISINES },
  );
  const listForDraft = vi.fn(async () => options.files ?? []);
  const usage = vi.fn(async () => NO_USAGE);
  const ownedThumbnailUrls = vi.fn(
    async (_type: string, _owner: string, ids: readonly string[]) =>
      new Map(ids.map((id) => [id, `/media/blob?key=${id}.thumb&sig=x`])),
  );
  const warn = vi.fn();
  const draft = new HotelFormDraft(
    submissions.typed,
    { list } as unknown as HotelFormSectionsRepository,
    { contributors } as unknown as HotelFormPeopleRepository,
    { get } as unknown as ConfigService,
    { warn } as unknown as AppLogger,
    { listForDraft } as unknown as HotelFormFilesRepository,
    { usage } as unknown as HotelFormFileBudgetsRepository,
    { ownedThumbnailUrls } as unknown as MediaService,
  );
  return { draft, submissions: submissions.repository, list, get, warn, ownedThumbnailUrls };
}

describe("HotelFormDraft.get", () => {
  it("answers every section, a saved one with its editor and an unsaved one at version 0", async () => {
    const rooms = sectionRow("rooms", { totalRooms: 40 }, { version: 3, isComplete: false });
    const built = build({ rows: [rooms] });
    const view = await built.draft.get(formSession());
    expect(hotelFormDraftView.parse(view)).toEqual(view);
    expect(view.sections.rooms).toEqual({
      answers: { totalRooms: 40 },
      version: 3,
      isComplete: false,
      noChanges: false,
      lastEditedBy: "Synthetic Colleague",
      lastEditedAt: FORM_EARLIER.toISOString(),
      isLastSaveYours: false,
      isUnreadable: false,
    });
    expect(view.sections.property).toEqual({
      answers: {},
      version: 0,
      isComplete: false,
      noChanges: false,
      lastEditedBy: null,
      lastEditedAt: null,
      isLastSaveYours: false,
      isUnreadable: false,
    });
    // The fact sheet section needs its month and a kept fact sheet (D-197 §4).
    expect(view.sections.fact_sheet_media.isComplete).toBe(false);
    expect(view.files).toEqual([]);
    expect(view.fileBudgets.photos).toEqual({ used: 0, max: UPLOAD_LIMITS.photosPerRequest });
  });

  it("answers the request's files, a kept photo with its thumbnail, and counts a kept fact sheet", async () => {
    const factSheet = sectionRow("fact_sheet_media", { factSheetAsOf: "2026-11" }, { version: 1 });
    const sheet = formFile({ id: FILE_A, slot: "fact_sheet", mediaId: null, documentId: DOC_ID });
    const photo = formFile({
      id: FILE_B,
      slot: "photo_property",
      detectedType: "jpeg",
      mediaId: MEDIA_ID,
      uploadedByPersonId: FORM_COLLEAGUE_ID,
      uploadedByName: "Synthetic Colleague",
    });
    const built = build({ rows: [factSheet], files: [sheet, photo] });
    const view = await built.draft.get(formSession());
    expect(hotelFormDraftView.parse(view)).toEqual(view);
    expect(view.sections.fact_sheet_media.isComplete).toBe(true);
    expect(built.ownedThumbnailUrls).toHaveBeenCalledWith("hotel_info_request", FORM_REQUEST_ID, [
      MEDIA_ID,
    ]);
    expect(view.files.map((file) => [file.id, file.uploadedBy, file.thumbnailUrl])).toEqual([
      [FILE_A, "Synthetic Person", null],
      [FILE_B, "Synthetic Colleague", `/media/blob?key=${MEDIA_ID}.thumb&sig=x`],
    ]);
  });

  it("counts each section's completeness from its stored answers and the current schema, not the stored flag", async () => {
    const cuisines = sectionRow("food_beverage", { cuisines: ["Indian"] }, { isComplete: false });
    const rooms = sectionRow("rooms", { totalRooms: 40 }, { isComplete: true });
    const view = await build({ rows: [cuisines, rooms] }).draft.get(formSession());
    expect(view.sections.food_beverage.isComplete).toBe(true);
    expect(view.sections.rooms.isComplete).toBe(false);
  });

  it("says a section is the caller's when they saved it last, by person and never by name", async () => {
    const mine = sectionRow("rooms", { totalRooms: 40 }, { lastEditorPersonId: FORM_PERSON_ID });
    // A colleague who shares the caller's name saved the property: theirs, whatever the name.
    const namesake = sectionRow(
      "property",
      { name: "Synthetic Lake Palace" },
      {
        lastEditedBy: "Synthetic Person",
      },
    );
    const view = await build({ rows: [mine, namesake] }).draft.get(formSession());
    expect(view.sections.rooms.isLastSaveYours).toBe(true);
    expect(view.sections.property.isLastSaveYours).toBe(false);
    expect(view.sections.venues.isLastSaveYours).toBe(false);
  });

  it("answers the request's reference, kind, status and state, label, note and expiry", async () => {
    const view = await build().draft.get(formSession());
    expect(view.request).toEqual({
      reference: FORM_REFERENCE,
      kind: "onboarding",
      status: "open",
      state: "ready",
      displayLabel: "Monsoon refresh",
      staffNote: "Rooms first, please",
      expiresAt: FORM_LATER.toISOString(),
      submittedAt: null,
      submittedBy: null,
      changesRequestedNote: null,
    });
  });

  it("answers the note staff sent the request back with while changes are requested (HF-07)", async () => {
    const sentBack = submittedRequest({
      status: "changes_requested",
      changesRequestedNote: "Please add the room sizes",
    });
    const view = await build({ request: sentBack }).draft.get(formSession());
    expect(view.request).toMatchObject({
      status: "changes_requested",
      state: "ready",
      changesRequestedNote: "Please add the room sizes",
    });
  });

  it.each(["open", "submitted", "in_review", "merged"] as const)(
    "answers no changes-requested note once the request is %s, though an earlier round left one",
    async (status) => {
      const request = submittedRequest({
        status,
        changesRequestedNote: "Please add the room sizes",
      });
      const view = await build({ request }).draft.get(formSession());
      expect(view.request.status).toBe(status);
      expect(view.request.changesRequestedNote).toBeNull();
    },
  );

  it("answers who submitted and when, and the state the status says, once submitted", async () => {
    const view = await build({ request: submittedRequest() }).draft.get(formSession());
    expect(view.request).toMatchObject({
      status: "submitted",
      state: "locked",
      submittedAt: FORM_EARLIER.toISOString(),
      submittedBy: "Synthetic Person",
    });
  });

  it("names the people helping by name and designation, marking the caller, never their mobiles", async () => {
    const view = await build().draft.get(formSession());
    expect(view.contributors).toEqual([
      { fullName: "Synthetic Person", designation: "General Manager", isYou: true },
      { fullName: "Synthetic Colleague", designation: "Sales Manager", isYou: false },
    ]);
  });

  it("leaves unnamed another person who withdrew their privacy notice consent, though never the caller", async () => {
    const withdrawn = PEOPLE.map((person) => ({ ...person, isNamed: false }));
    const view = await build({ people: withdrawn }).draft.get(formSession());
    expect(view.contributors).toEqual([
      { fullName: "Synthetic Person", designation: "General Manager", isYou: true },
      { fullName: null, designation: null, isYou: false },
    ]);
    const unnamed = sectionRow("rooms", { totalRooms: 40 }, { lastEditedBy: null });
    const rooms = await build({
      rows: [unnamed],
      request: submittedRequest({ submittedBy: null }),
    }).draft.get(formSession());
    expect(rooms.sections.rooms).toMatchObject({
      lastEditedBy: null,
      lastEditedAt: FORM_EARLIER.toISOString(),
    });
    expect(rooms.request).toMatchObject({
      submittedBy: null,
      submittedAt: FORM_EARLIER.toISOString(),
    });
  });

  it("answers the API's clock when it read the draft, which the page measures recent saves against", async () => {
    const view = await build().draft.get(formSession(), FORM_NOW);
    expect(view.readAt).toBe(FORM_NOW.toISOString());
  });

  it("answers the caps and the cuisine and facility choices, each with its Other", async () => {
    const built = build();
    const view = await built.draft.get(formSession());
    expect(view.caps).toEqual(HOTEL_FORM_CAPS);
    expect(view.options).toEqual({
      cuisines: { options: CUISINES, other: HOTEL_CUISINE_OTHER },
      facilities: { options: [...HOTEL_FACILITY_OPTIONS], other: HOTEL_FACILITY_OTHER },
    });
    expect(built.get).toHaveBeenCalledWith("hotel.cuisine_options");
    expect(built.submissions.noticeSubject).not.toHaveBeenCalled();
  });

  it("answers 401 not_active for a request that left the form since the guard passed", async () => {
    for (const request of [null, formSubmission({ status: "rejected" })]) {
      const refused = await refusalOf(build({ request }).draft.get(formSession()));
      expect(refused && hotelFormSessionRefusalOf(refused)).toBe("not_active");
    }
  });

  it("answers a stored section that no longer reads as unreadable and empty, never failing the draft", async () => {
    const broken = sectionRow("rooms", { rows: "many", totalRooms: 40 }, { version: 4 });
    const property = sectionRow("property", { name: "Synthetic Lake Palace" });
    const built = build({ rows: [broken, property] });
    const view = await built.draft.get(formSession());
    expect(hotelFormDraftView.parse(view)).toEqual(view);
    expect(view.sections.rooms).toEqual({
      answers: {},
      version: 4,
      isComplete: false,
      noChanges: false,
      lastEditedBy: "Synthetic Colleague",
      lastEditedAt: FORM_EARLIER.toISOString(),
      isLastSaveYours: false,
      isUnreadable: true,
    });
    expect(view.sections.property).toMatchObject({
      answers: { name: "Synthetic Lake Palace" },
      isUnreadable: false,
    });
    expect(view.sections.venues.isUnreadable).toBe(false);
  });

  it("logs a section that no longer reads by its request, key and versions, never its answers", async () => {
    const broken = sectionRow("rooms", { rows: "Synthetic many", totalRooms: 40 }, { version: 4 });
    const built = build({ rows: [broken] });
    await built.draft.get(formSession());
    expect(built.warn).toHaveBeenCalledTimes(1);
    expect(built.warn).toHaveBeenCalledWith("hotel_form.section_unreadable", {
      requestId: FORM_REQUEST_ID,
      section: "rooms",
      version: 4,
      schemaVersion: 1,
      issues: [{ path: "rows", code: "invalid_type" }],
    });
    expect(JSON.stringify(built.warn.mock.calls)).not.toContain("Synthetic many");
  });
});
