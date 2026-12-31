import {
  HOTEL_IMPORT_COLUMNS,
  HOTEL_IMPORT_MAX_BYTES,
  VENUE_IMPORT_COLUMNS,
  type HotelImportResult,
  type HotelImportRowReport,
} from "@ampm/core";

import {
  addLabel,
  changingHeadline,
  changingRows,
  checkedNote,
  checkedTitle,
  dryRunDestinationsNote,
  hasChanges,
  hasRejections,
  importColumnsHint,
  importFigures,
  importedNote,
  importedTitle,
  importInputProblem,
  importRowName,
  importStep,
  importTemplateCsv,
  importTitle,
  moreRowsText,
  outcomeLabel,
  rowProblems,
  utf8Length,
} from "./hotel-import.format";

function result(overrides: Partial<HotelImportResult> = {}): HotelImportResult {
  return {
    importJobId: "018f0000-0000-7000-8000-00000000f001",
    kind: "hotels",
    dryRun: false,
    applied: true,
    totalRows: 50,
    created: 48,
    updated: 0,
    unchanged: 0,
    destinationsCreated: 3,
    mediaRegistered: 0,
    rejected: [],
    rows: [],
    ...overrides,
  };
}

function row(overrides: Partial<HotelImportRowReport> = {}): HotelImportRowReport {
  return {
    line: 2,
    slug: "synthetic-lake-hotel",
    name: "Synthetic Lake Hotel",
    outcome: "update",
    changedFields: [],
    ...overrides,
  };
}

describe("hotel-import.format", () => {
  it("takes each kind's columns from core", () => {
    expect(importColumnsHint("hotels").split(", ")).toEqual([...HOTEL_IMPORT_COLUMNS]);
    expect(importColumnsHint("venues").split(", ")).toEqual([...VENUE_IMPORT_COLUMNS]);
  });

  it("builds a kind's template as the header row alone, marked UTF-8 so Excel keeps ₹ and Indic names", () => {
    const template = importTemplateCsv("hotels");
    expect(template).toBe(`\uFEFF${HOTEL_IMPORT_COLUMNS.join(",")}`);
    expect(template.split("\r\n")).toHaveLength(1);
    expect(template.startsWith("\uFEFFdestinationSlug,destinationName,slug,name,")).toBe(true);
    expect(importTemplateCsv("venues")).toBe(`\uFEFF${VENUE_IMPORT_COLUMNS.join(",")}`);
  });

  it("titles the page with what is being imported", () => {
    expect(importTitle("rates")).toBe("Import rates");
    expect(importTitle(null)).toBe("Import");
  });

  it("moves a file through its three steps, back to the check once it changes", () => {
    const checked = { dryRun: true };
    expect(importStep({ hasFile: false, result: null, isStale: false })).toBe(0);
    expect(importStep({ hasFile: true, result: null, isStale: false })).toBe(1);
    expect(importStep({ hasFile: true, result: checked, isStale: false })).toBe(2);
    expect(importStep({ hasFile: true, result: checked, isStale: true })).toBe(1);
    expect(importStep({ hasFile: true, result: { dryRun: false }, isStale: false })).toBe(3);
  });

  describe("a checked file", () => {
    const checked = (overrides: Partial<HotelImportResult>) =>
      result({ dryRun: true, applied: false, created: 0, destinationsCreated: 0, ...overrides });

    it("says how many rows need a look, and what is ready", () => {
      const mixed = checked({
        created: 40,
        updated: 5,
        unchanged: 3,
        rejected: [
          { line: 5, errors: [] },
          { line: 9, errors: [] },
        ],
      });
      expect(hasRejections(mixed)).toBe(true);
      expect(checkedTitle(mixed)).toBe("45 rows are ready");
      expect(checkedNote(mixed)).toBe(
        "Fix the other two in your spreadsheet, then check the file again. Nothing is added until you say so.",
      );
      expect(addLabel(mixed)).toBe("Save 45 rows");
      expect(importFigures(mixed).map(({ value, note }) => `${value} ${note}`)).toEqual([
        "40 New hotels",
        "5 Changed",
        "3 The same as ours",
        "2 With a problem",
      ]);
      const refused = checked({ rejected: [{ line: 5, errors: [] }] });
      expect(checkedTitle(refused)).toBe("No row is ready yet");
      expect(checkedNote(refused)).toBe("Fix it in your spreadsheet, then check the file again.");
    });

    it("says every row is ready, with the new places and photos it brings", () => {
      const clean = checked({
        totalRows: 2,
        created: 2,
        destinationsCreated: 1,
        mediaRegistered: 2,
      });
      expect(checkedTitle(clean)).toBe("Two rows are ready");
      expect(checkedNote(clean)).toBe(
        "It also adds 1 new place and 2 photos. Nothing is added until you say so.",
      );
      expect(addLabel(clean)).toBe("Add 2 rows");
      expect(dryRunDestinationsNote(clean)).toBe("It also adds 1 new place.");
      expect(dryRunDestinationsNote(checked({ created: 1 }))).toBeNull();
      expect(checkedTitle(checked({ totalRows: 1, created: 1 }))).toBe("One row is ready");
      expect(addLabel(checked({ updated: 1 }))).toBe("Update the row");
      expect(addLabel(checked({ mediaRegistered: 3 }))).toBe("Add 3 photos");
    });

    it("says when nothing in it is new", () => {
      const same = checked({ totalRows: 3, unchanged: 3 });
      expect(checkedTitle(same)).toBe("Nothing new in 3 rows");
      expect(checkedNote(same)).toBe("Every row is the same as ours.");
    });
  });

  describe("an import that ran", () => {
    it("counts what it added and updated, and what it left", () => {
      const both = result({ updated: 2, unchanged: 8, mediaRegistered: 4 });
      expect(importedTitle(both)).toBe("48 hotels added, 2 updated");
      expect(importedNote(both)).toBe("8 were the same as ours. With 3 new places and 4 photos.");
      expect(importedTitle(result({ created: 1 }))).toBe("1 hotel added");
      expect(importedTitle(result({ created: 0, updated: 3 }))).toBe("3 hotels updated");
      expect(importedNote(result({ destinationsCreated: 0 }))).toBeNull();
    });

    it("counts the photos it added to hotels that were otherwise the same", () => {
      const photos = result({
        created: 0,
        unchanged: 3,
        destinationsCreated: 0,
        mediaRegistered: 3,
      });
      expect(importedTitle(photos)).toBe("3 photos added");
      expect(importedNote(photos)).toBe("3 were the same as ours.");
    });

    // The API answers `applied: false` when a real run wrote nothing (core hotelImportResult).
    it("says nothing was added when it wrote nothing, and why", () => {
      const none = result({
        applied: false,
        created: 0,
        unchanged: 2,
        destinationsCreated: 0,
        rejected: [{ line: 3, errors: [] }],
      });
      expect(importedTitle(none)).toBe("Nothing was added");
      expect(importedNote(none)).toBe("2 were the same as ours. 1 still needs a look.");
    });
  });

  describe("the rows", () => {
    const report = result({
      dryRun: true,
      applied: false,
      rows: [
        row({ line: 4, slug: "synthetic-hill-resort", outcome: "create", changedFields: ["name"] }),
        row({ line: 2, changedFields: ["city", "mapsUrl"] }),
        row({ line: 3, slug: "synthetic-fort-hotel", outcome: "unchanged" }),
        row({ line: 5, slug: null, outcome: "error" }),
      ],
      rejected: [{ line: 5, errors: [{ field: "name", message: "required" }] }],
    });

    it("lists the rows that add or change something, in the file's order", () => {
      expect(changingRows(report).map((r) => r.line)).toEqual([2, 4]);
      expect(changingHeadline(report)).toBe("Two hotels ready");
      expect(changingHeadline(result({ rows: [row()] }))).toBe("One hotel saved");
      expect(changingHeadline(result())).toBeNull();
      expect(outcomeLabel("hotels", "create")).toBe("New hotel");
      expect(outcomeLabel("rooms", "update")).toBe("Update");
      expect(outcomeLabel("rooms", "unchanged")).toBe("Same as ours");
      expect(outcomeLabel("rooms", "error")).toBe("Needs a look");
    });

    it("names a row by its hotel, or by its room under its hotel", () => {
      expect(importRowName(row(), "hotels")).toEqual({
        name: "Synthetic Lake Hotel",
        hotel: "synthetic-lake-hotel",
      });
      expect(importRowName(row({ name: "Garden Suite" }), "rooms").name).toBe("Garden Suite");
      expect(importRowName(row({ name: null }), "rooms")).toEqual({
        name: "synthetic-lake-hotel",
        hotel: null,
      });
      expect(importRowName(undefined, "hotels").name).toBe("Not read");
    });

    it("says what is wrong with a row, a line for each cell", () => {
      const errors = [
        { field: "destinationSlug", message: "required" },
        { field: "website", message: "invalid url" },
      ];
      expect(rowProblems({ line: 5, errors })).toEqual([
        "destinationSlug: required",
        "website: invalid url",
      ]);
      const whole = [
        { field: "row", message: "This row has too many cells" },
        { field: "facilities.1", message: "Keep this to 120 characters" },
      ];
      expect(rowProblems({ line: 6, errors: whole })).toEqual([
        "This row has too many cells",
        "facilities: Keep this to 120 characters",
      ]);
    });

    // The downloaded report itself is tested in hotel-import.report.test.ts.
    it("caps the lists on screen and points at the download for the rest", () => {
      expect(moreRowsText(20)).toBeNull();
      expect(moreRowsText(23)).toBe("3 more in the list you can download");
    });
  });

  it("says whether a preview would add, update or register anything", () => {
    expect(hasChanges(result({ created: 0, updated: 1 }))).toBe(true);
    expect(hasChanges(result({ created: 0, updated: 0, unchanged: 3 }))).toBe(false);
    // An image never makes a row an update: a file that only adds images still imports something.
    expect(hasChanges(result({ created: 0, updated: 0, unchanged: 3, mediaRegistered: 2 }))).toBe(
      true,
    );
  });

  it("refuses an empty file and one over the 5 MB cap before it is sent", () => {
    expect(importInputProblem("  \n ")).toBe("Choose a file, or paste its rows, first");
    expect(importInputProblem("destinationSlug,name")).toBeNull();
    expect(importInputProblem("a".repeat(HOTEL_IMPORT_MAX_BYTES + 1))).toBe(
      "This is over 5 MB: split it into smaller files",
    );
    expect(utf8Length("aé€😀")).toBe(1 + 2 + 3 + 4);
  });
});
