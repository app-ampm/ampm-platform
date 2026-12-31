import { formRound } from "@ampm/ui/testing";

import { jsonResponse, ok } from "../../test/api";
import { fireEvent, screen, within } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { HotelImportScreen } from "./hotel-import-screen";
import {
  appliedResult,
  dryRunResult,
  IMPORT_CSV,
  IMPORT_JOB_ID,
  importFetch,
  type ImportRequest,
} from "./hotel-import.test-utils";
import { pickCsvFile } from "./pick-csv-file";
import { renderWithApi, routedFetch, type FetchFn } from "./hotels-admin.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn(), replace: jest.fn() }),
}));

jest.mock("./pick-csv-file", () => ({ pickCsvFile: jest.fn() }));

beforeEach(() => {
  jest.mocked(pickCsvFile).mockReset();
});

async function renderImport(fetchImpl: FetchFn): Promise<void> {
  await renderWithApi(<HotelImportScreen />, fetchImpl);
}

/** Pastes the CSV and presses Check the file. */
async function check(csv = IMPORT_CSV): Promise<void> {
  await fireEvent.changeText(await screen.findByTestId("hotel-import-content"), csv);
  await fireEvent.press(screen.getByTestId("hotel-import-validate"));
}

describe("HotelImportScreen: checking a file", () => {
  it("checks the raw CSV and reports each row without saving", async () => {
    const requests: ImportRequest[] = [];
    await renderImport(importFetch(requests));
    await check();
    const summary = await screen.findByTestId("hotel-import-summary");
    expect(within(summary).getByText("Two rows are ready")).toBeOnTheScreen();
    expect(
      within(summary).getByText(
        "Fix the other one in your spreadsheet, then check the file again. Nothing is added until you say so.",
      ),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("hotel-import-figures")).getByText("With a problem"),
    ).toBeOnTheScreen();
    // The file goes up as it is, raw bytes on the kind's preview address, never wrapped in JSON.
    expect(requests).toEqual([
      {
        path: "/hotels-admin/imports/hotels",
        body: IMPORT_CSV,
        contentType: "application/octet-stream",
      },
    ]);
    expect(screen.getByText("Two hotels ready")).toBeOnTheScreen();
    expect(screen.getByTestId("hotel-import-row-2")).toHaveTextContent("Updatecity");
    expect(screen.getByTestId("hotel-import-row-4")).toHaveTextContent(
      "New hoteldestinationSlug, name",
    );
    expect(screen.getByTestId("hotel-import-rejected-3")).toHaveTextContent(
      "destinationSlug: required",
    );
    // The outcome is announced (its own live toast), not only shown on the page.
    expect(screen.getByText("Checked. Some rows need a look.")).toBeOnTheScreen();
  });

  it("keeps the check with the rows, for a phone's keyboard", async () => {
    await renderImport(routedFetch({ "/me": () => ok(staffMeFixture(["HT"])) }));
    const form = within(formRound(await screen.findByTestId("hotel-import-content")));
    expect(form.getByTestId("hotel-import-validate")).toBeOnTheScreen();
  });

  it("says when a file would add new places", async () => {
    await renderImport(
      importFetch([], { dry: { hotels: dryRunResult({ destinationsCreated: 1 }) } }),
    );
    await check();
    expect(await screen.findByText("It also adds 1 new place.")).toBeOnTheScreen();
    expect(
      screen.getByText(/It also adds 1 new place\. Nothing is added until you say so\.$/),
    ).toBeOnTheScreen();
  });

  it("refuses an empty or whitespace-only file and sends nothing", async () => {
    const requests: ImportRequest[] = [];
    await renderImport(importFetch(requests));
    await fireEvent.press(await screen.findByTestId("hotel-import-validate"));
    expect(await screen.findByText("Choose a file, or paste its rows, first")).toBeOnTheScreen();
    await check("   \n  \t");
    expect(requests).toEqual([]);
  });

  it("shows the server's message when it refuses the check, and stays on the file", async () => {
    await renderImport(
      routedFetch({
        "/me": () => ok(staffMeFixture(["HT"])),
        "/hotels-admin/imports/hotels": () =>
          jsonResponse({ error: { code: "forbidden", message: "You cannot import hotels." } }, 403),
      }),
    );
    await check();
    expect(await screen.findByText("You cannot import hotels.")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-import-result")).toBeNull();
    expect(screen.getByTestId("hotel-import-content")).toBeOnTheScreen();
  });
});

describe("HotelImportScreen: adding what was checked", () => {
  it("offers no adding until a file is checked, then adds that check by its job id", async () => {
    const requests: ImportRequest[] = [];
    await renderImport(importFetch(requests));
    await screen.findByTestId("hotel-import-content");
    expect(screen.queryByTestId("hotel-import-run")).toBeNull();
    await check();
    expect(await screen.findByText("Save 2 rows")).toBeOnTheScreen();
    expect(screen.getByTestId("hotel-import-ttl")).toHaveTextContent(
      "This check is good for 24 hours.",
    );
    await fireEvent.press(screen.getByTestId("hotel-import-run"));
    expect(await screen.findByText("Hotels added")).toBeOnTheScreen();
    expect(screen.getByText("1 hotel added, 1 updated")).toBeOnTheScreen();
    expect(screen.getByText("1 still needs a look. With 1 new place.")).toBeOnTheScreen();
    // Adding sends the job, never the file again: an empty JSON body on the apply address.
    expect(requests[1]).toEqual({
      path: `/hotels-admin/imports/hotels/${IMPORT_JOB_ID}/apply`,
      body: "{}",
      contentType: "application/json",
    });
    // A check adds its rows once: the way on is another file.
    expect(screen.queryByTestId("hotel-import-run")).toBeNull();
    await fireEvent.press(screen.getByTestId("hotel-import-restart"));
    expect(await screen.findByTestId("hotel-import-content")).toHaveDisplayValue("");
  });

  it("asks for another check once the file changes, marking the report as the old file's", async () => {
    const requests: ImportRequest[] = [];
    await renderImport(importFetch(requests));
    await check();
    await screen.findByTestId("hotel-import-run");
    await fireEvent.press(screen.getByTestId("hotel-import-change"));
    // Back on the file, the check is still there to return to until the file changes.
    expect(await screen.findByTestId("hotel-import-back")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("hotel-import-content"), `${IMPORT_CSV}\nx,y`);
    expect(screen.queryByTestId("hotel-import-back")).toBeNull();
    expect(screen.getByTestId("hotel-import-result-stale")).toHaveTextContent(
      /This is of the file as it was before your last change/,
    );
    expect(screen.queryByTestId("hotel-import-run")).toBeNull();
    expect(requests).toHaveLength(1);
  });

  it("goes back to the last check while the file is still the one it checked", async () => {
    const requests: ImportRequest[] = [];
    await renderImport(importFetch(requests));
    await check();
    await fireEvent.press(await screen.findByTestId("hotel-import-change"));
    expect(screen.getByTestId("hotel-import-content")).toHaveDisplayValue(IMPORT_CSV);
    await fireEvent.press(screen.getByTestId("hotel-import-back"));
    expect(screen.getByTestId("hotel-import-run")).toBeOnTheScreen();
    expect(requests).toHaveLength(1);
  });

  it("adds the photos of a file whose rows are all the same as ours", async () => {
    const requests: ImportRequest[] = [];
    const rows = [
      {
        line: 2,
        slug: "synthetic-lake-hotel",
        name: "Synthetic Lake Hotel",
        outcome: "unchanged" as const,
        changedFields: [],
      },
    ];
    const images = { totalRows: 1, created: 0, updated: 0, unchanged: 1, rejected: [], rows };
    const dry = dryRunResult({ ...images, mediaRegistered: 1 });
    const applied = appliedResult({ ...images, mediaRegistered: 1, destinationsCreated: 0 });
    await renderImport(importFetch(requests, { dry: { hotels: dry }, applied }));
    await check();
    expect(await screen.findByText("Checked. Every row can be read.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Add 1 photo"));
    expect(await screen.findByText("1 photo added")).toBeOnTheScreen();
    expect(screen.getByText("1 was the same as ours.")).toBeOnTheScreen();
    expect(requests).toHaveLength(2);
  });

  it("offers nothing to add when no row is new, changed or brings a photo", async () => {
    const nothing = dryRunResult({
      totalRows: 2,
      created: 0,
      updated: 0,
      unchanged: 2,
      rejected: [],
      rows: [],
    });
    await renderImport(importFetch([], { dry: { hotels: nothing } }));
    await check();
    expect(await screen.findByText("Nothing new in 2 rows")).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-import-run")).toBeNull();
  });

  // An import that wrote nothing answers `applied: false` (core hotelImportResult): its rows matched
  // the catalogue by then, or were refused as changed since the preview.
  it("says nothing was added when every row was the same as ours by then", async () => {
    const unchanged = { created: 0, updated: 0, unchanged: 3, rejected: [], rows: [] };
    const fetch = importFetch([], {
      applied: appliedResult({ ...unchanged, applied: false, destinationsCreated: 0 }),
    });
    await renderImport(fetch);
    await check();
    await fireEvent.press(await screen.findByTestId("hotel-import-run"));
    expect((await screen.findAllByText("Nothing was added")).length).toBeGreaterThan(0);
    expect(screen.getByText("3 were the same as ours.")).toBeOnTheScreen();
  });
});

describe("HotelImportScreen: choosing a file", () => {
  it("fills the box and names the file, and drops the name once the rows are edited", async () => {
    jest.mocked(pickCsvFile).mockResolvedValue({ content: IMPORT_CSV, name: "hotels.csv" });
    await renderImport(importFetch([]));
    await fireEvent.press(await screen.findByTestId("hotel-import-choose"));
    expect(await screen.findByText("hotels.csv")).toBeOnTheScreen();
    expect(await screen.findByDisplayValue(IMPORT_CSV)).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("hotel-import-content"), `${IMPORT_CSV}\nx,y`);
    expect(screen.queryByText("hotels.csv")).not.toBeOnTheScreen();
  });

  it("says a chosen file over 5 MB was not read, leaving the box as it was", async () => {
    jest.mocked(pickCsvFile).mockResolvedValue({ content: null, name: "big.csv" });
    await renderImport(importFetch([]));
    await fireEvent.press(await screen.findByTestId("hotel-import-choose"));
    expect(
      await screen.findByText("big.csv is over 5 MB: split it into smaller files"),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("hotel-import-content").props.value).toBe("");
    expect(screen.queryByText("big.csv")).not.toBeOnTheScreen();
  });

  it("leaves the form empty when no file is chosen", async () => {
    const requests: ImportRequest[] = [];
    jest.mocked(pickCsvFile).mockResolvedValue(null);
    await renderImport(importFetch(requests));
    await fireEvent.press(await screen.findByTestId("hotel-import-choose"));
    await fireEvent.press(screen.getByTestId("hotel-import-validate"));
    expect(await screen.findByText("Choose a file, or paste its rows, first")).toBeOnTheScreen();
    expect(requests).toEqual([]);
  });
});
