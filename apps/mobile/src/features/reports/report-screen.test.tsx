import type { ReactElement } from "react";

import { GUESTS_FEATURE, WEDDING_DAY_FEATURE, WEDDINGS_FEATURE } from "@ampm/core";
import type { WeddingReport } from "@ampm/policy";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  OTHER_WEDDING_ID,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  weddingSummaryFixture,
} from "../weddings/weddings.test-utils";
import { ReportScreen } from "./report-screen";
import { ANSWERS, REQUEST_ID, reportsApi, VENDOR_ID } from "./reports.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const mockDownload = jest.fn((_name: string, _csv: string) => true);
const mockDevice = { canSave: true };
jest.mock("../admin/download-file", () => ({
  get CAN_SAVE_FILES() {
    return mockDevice.canSave;
  },
}));
jest.mock("../admin/download-csv", () => ({
  downloadCsv: (name: string, csv: string) => mockDownload(name, csv),
}));

type Roles = Parameters<typeof weddingsMe>[0];
const guestsOn = (roles: Roles) =>
  weddingsMe(roles, { features: [WEDDINGS_FEATURE, GUESTS_FEATURE] });
const dayOn = (roles: Roles) =>
  weddingsMe(roles, { features: [WEDDINGS_FEATURE, WEDDING_DAY_FEATURE] });
const allOn = (roles: Roles) =>
  weddingsMe(roles, { features: [WEDDINGS_FEATURE, GUESTS_FEATURE, WEDDING_DAY_FEATURE] });

const REPORTS = "/projects-admin/reports";
const show = (element: ReactElement, api: ReturnType<typeof reportsApi>) =>
  renderWithApi(element, api.fetch);
/** What was last asked of a report. */
const askedOf = (api: ReturnType<typeof reportsApi>, report: string): string | undefined =>
  api.sent
    .filter(({ path }) => path === `${REPORTS}/${report}`)
    .at(-1)
    ?.query.toString();

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
  mockDownload.mockClear();
  mockDevice.canSave = true;
});

describe("one report (TW-83, D-342)", () => {
  it.each<[WeddingReport, RegExp, object | string]>([
    ["weddings", /^Ananya & Kabir, 12 to 14 February 2027, run by/, { projectId: WEDDING_ID }],
    ["answers", /^Mandap with marigolds, Design for Ananya/, { projectId: WEDDING_ID }],
    ["guests", /^Sangeet, Ananya & Kabir, .*22 of 40 coming/, { wedding: WEDDING_ID }],
    ["budgets", /^Ananya & Kabir, 7 of 10 lines approved/, { projectId: WEDDING_ID }],
    ["margins", /^Ananya & Kabir, they approved ₹40,00,000/, { projectId: WEDDING_ID }],
    ["vendors", /^Marigold Lane, Décor, for Ananya/, { vendorId: VENDOR_ID }],
    ["functions", /^Sangeet, Ananya & Kabir, .*Stuck, checks: 10 of 12/, { projectId: WEDDING_ID }],
    ["closing", /^Ananya & Kabir, .*closing: 4 left/, { projectId: WEDDING_ID }],
    ["hotel-requests", /^The Sharma wedding asked Raj Niwas/, `/enquiries/${REQUEST_ID}`],
  ])("%s lists its rows, each opening what it is about", async (report, row, opened) => {
    await show(<ReportScreen report={report} />, reportsApi(allOn(["SA"])));
    expect(await screen.findByTestId("report-summary")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByLabelText(row));
    expect(mockPush).toHaveBeenLastCalledWith(
      typeof opened === "string" ? opened : expect.objectContaining({ params: opened }),
    );
  });

  it("narrows the guests to one wedding, and is nobody's while guests are switched off", async () => {
    const api = reportsApi(guestsOn(["RG"]));
    await show(<ReportScreen report="guests" />, api);
    expect(
      await screen.findByText("Three of 12 households have still to answer"),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("report-weddings")).toBeOnTheScreen();
    expect(screen.getByTestId("report-download")).toBeOnTheScreen();
    expect(askedOf(api, "guests")).toBe("weddings=current");
    await screen.unmount();
    const off = reportsApi(weddingsMe(["RG"]));
    await show(<ReportScreen report="guests" />, off);
    expect(await screen.findByTestId("reports-forbidden")).toBeOnTheScreen();
    expect(askedOf(off, "guests")).toBeUndefined();
  });

  it("keeps every margin inside the panel that says only the team sees it", async () => {
    await show(<ReportScreen report="margins" />, reportsApi(weddingsMe(["PM"])));
    const rows = within(await screen.findByTestId("report-rows"));
    expect(rows.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(rows.getByText("16.1%, under")).toBeOnTheScreen();
    const sums = within(screen.getByTestId("report-summary"));
    expect(sums.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(sums.getByText("₹16,04,000, 20.1%")).toBeOnTheScreen();
  });

  it("shows what a wedding left to Finance alone, inside the panel that says who sees it", async () => {
    await show(<ReportScreen report="closing" />, reportsApi(dayOn(["FA"])));
    const rows = within(await screen.findByTestId("report-rows"));
    expect(rows.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(rows.getByText("₹6,44,000, 16.1%")).toBeOnTheScreen();
    const left = within(screen.getByTestId("report-left"));
    expect(left.getByText("Only the team sees this")).toBeOnTheScreen();
    // Finance reads it on the page, and takes no file of it (§5.16).
    expect(screen.queryByTestId("report-download")).toBeNull();
    await screen.unmount();
    await show(<ReportScreen report="closing" />, reportsApi(dayOn(["PM"])));
    expect(await screen.findByText("Two of five weddings have something open")).toBeOnTheScreen();
    expect(await screen.findByText("4 left")).toBeOnTheScreen();
    expect(screen.queryByTestId("report-left")).toBeNull();
    expect(screen.queryByText("We keep")).toBeNull();
    expect(screen.getByTestId("report-download")).toBeOnTheScreen();
  });

  it("has the two on running and closing weddings only while the wedding day is on", async () => {
    for (const report of ["functions", "closing"] as const) {
      const off = reportsApi(weddingsMe(["PM"]));
      await show(<ReportScreen report={report} />, off);
      expect(await screen.findByTestId("reports-forbidden")).toBeOnTheScreen();
      expect(askedOf(off, report)).toBeUndefined();
      await screen.unmount();
    }
  });

  it("asks again when it is narrowed, by which weddings and which answers", async () => {
    const api = reportsApi(weddingsMe(["SA"]));
    await show(<ReportScreen report="answers" />, api);
    await screen.findByTestId("report-table");
    expect(askedOf(api, "answers")).toBe("weddings=current&state=all");
    await fireEvent.press(screen.getByRole("tab", { name: "Late" }));
    await waitFor(() => expect(askedOf(api, "answers")).toBe("weddings=current&state=late"));
    await fireEvent.press(screen.getByRole("tab", { name: "Finished" }));
    await waitFor(() => expect(askedOf(api, "answers")).toBe("weddings=finished&state=late"));
  });

  it("can be about one wedding alone, until other weddings are chosen", async () => {
    const other = weddingSummaryFixture({ id: OTHER_WEDDING_ID, name: "Meera & Dev" });
    const api: ReturnType<typeof reportsApi> = reportsApi(weddingsMe(["SA"]), {
      "/projects-admin/weddings": () =>
        ok({
          items:
            api.sent.at(-1)?.query.get("view") === "coming_up"
              ? [weddingSummaryFixture(), other]
              : [],
          nextCursor: null,
        }),
    });
    await show(<ReportScreen report="vendors" />, api);
    await fireEvent.press(await screen.findByTestId("report-wedding"));
    await fireEvent.press(await screen.findByText("Meera & Dev"));
    const one = `weddings=current&projectId=${OTHER_WEDDING_ID}`;
    await waitFor(() => expect(askedOf(api, "vendors")).toBe(one));
    await fireEvent.press(screen.getByRole("tab", { name: "All" }));
    await waitFor(() => expect(askedOf(api, "vendors")).toBe("weddings=all"));
  });

  it("counts requests to hotels from a day back", async () => {
    const api = reportsApi(weddingsMe(["HT"]));
    await show(<ReportScreen report="hotel-requests" />, api);
    await screen.findByTestId("report-table");
    expect(askedOf(api, "hotel-requests")).toBe("");
    await fireEvent.press(screen.getByRole("tab", { name: "30 days" }));
    await waitFor(() => expect(askedOf(api, "hotel-requests")).toBe("from=2026-10-07"));
  });

  it("says that nothing is like this, beside what all of them come to", async () => {
    const api = reportsApi(weddingsMe(["SA"]), {
      [`${REPORTS}/answers`]: () =>
        ok({ summary: ANSWERS, items: [], nextCursor: null, truncated: false }),
    });
    await show(<ReportScreen report="answers" />, api);
    expect(await screen.findByText("Nothing like this was asked.")).toBeOnTheScreen();
    expect(screen.getByTestId("report-summary")).toBeOnTheScreen();
  });

  it("says when it is not all of it, and when it can't be read", async () => {
    const cut = reportsApi(weddingsMe(["SA"]), {
      [`${REPORTS}/answers`]: () =>
        ok({ summary: ANSWERS, items: [], nextCursor: null, truncated: true }),
    });
    await show(<ReportScreen report="answers" />, cut);
    expect(await screen.findByText(/stops at the first 5,000 rows/)).toBeOnTheScreen();
    await screen.unmount();
    const failed = reportsApi(weddingsMe(["SA"]), {
      [`${REPORTS}/answers`]: () => failure("internal", 500, "no"),
    });
    await show(<ReportScreen report="answers" />, failed);
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
  });

  it("is not there for a role without it, nor for an address that names none", async () => {
    const api = reportsApi(weddingsMe(["VC"]));
    await show(<ReportScreen report="margins" />, api);
    expect(await screen.findByTestId("reports-forbidden")).toBeOnTheScreen();
    expect(askedOf(api, "margins")).toBeUndefined();
    await screen.unmount();
    await show(<ReportScreen report={null} />, api);
    expect(await screen.findByTestId("report-unknown")).toBeOnTheScreen();
  });
});

describe("a report in the team's new look (D-363)", () => {
  const showNew = (report: WeddingReport, api: ReturnType<typeof reportsApi>) =>
    show(
      <InNewLook me={weddingsMe(["SA"])}>
        <ReportScreen report={report} />
      </InNewLook>,
      api,
    );

  it.each([1440, 390])("is narrowed by picks in one row, at %i wide", async (width) => {
    mockWindow.width = width;
    const api = reportsApi(weddingsMe(["SA"]));
    await showNew("answers", api);
    await screen.findByTestId("report-table");
    await fireEvent.press(screen.getByTestId("report-state"));
    await fireEvent.press(await screen.findByRole("radio", { name: "Late" }));
    await waitFor(() => expect(askedOf(api, "answers")).toBe("weddings=current&state=late"));
    await fireEvent.press(screen.getByTestId("report-weddings"));
    await fireEvent.press(await screen.findByRole("radio", { name: "Finished" }));
    await waitFor(() => expect(askedOf(api, "answers")).toBe("weddings=finished&state=late"));
  });

  it("counts requests to hotels from a day back", async () => {
    const api = reportsApi(weddingsMe(["SA"]));
    await showNew("hotel-requests", api);
    await fireEvent.press(await screen.findByTestId("report-days"));
    await fireEvent.press(await screen.findByText("30 days"));
    await waitFor(() => expect(askedOf(api, "hotel-requests")).toBe("from=2026-10-07"));
  });

  it("keeps the mark on every margin, and the download beside the title on a phone", async () => {
    mockWindow.width = 390;
    await showNew("margins", reportsApi(weddingsMe(["SA"])));
    const rows = within(await screen.findByTestId("report-rows"));
    expect(rows.getByText("Only the team sees this")).toBeOnTheScreen();
    const sums = within(screen.getByTestId("report-summary"));
    expect(sums.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Download" })).toBeOnTheScreen();
  });
});

describe("a report as a file (P-10, D-342)", () => {
  const file = { fileName: "ampm-answers-2026-11-06.csv", csv: "Wedding\r\n", rowCount: 1 };
  const withFile = (truncated: boolean) =>
    reportsApi(weddingsMe(["SA"]), {
      [`${REPORTS}/answers/export`]: () => ok({ ...file, truncated }),
    });

  it("holds what is on the page, and says how much that was", async () => {
    const api = withFile(false);
    await show(<ReportScreen report="answers" />, api);
    await fireEvent.press(await screen.findByRole("tab", { name: "Late" }));
    await fireEvent.press(screen.getByTestId("report-download"));
    expect(await screen.findByText("Downloaded 1 row")).toBeOnTheScreen();
    expect(mockDownload).toHaveBeenCalledWith(file.fileName, file.csv);
    expect(askedOf(api, "answers/export")).toBe("weddings=current&state=late");
  });

  it("says when it was cut short, or can't be kept on a phone", async () => {
    await show(<ReportScreen report="answers" />, withFile(true));
    await fireEvent.press(await screen.findByTestId("report-download"));
    expect(await screen.findByText("Downloaded the first 1 row")).toBeOnTheScreen();
    await screen.unmount();
    mockDevice.canSave = false;
    const api = withFile(false);
    await show(<ReportScreen report="answers" />, api);
    await fireEvent.press(await screen.findByTestId("report-download"));
    expect(await screen.findByText("Download this from the website version")).toBeOnTheScreen();
    // Nobody took anything, so the server is not made to note that they did.
    expect(askedOf(api, "answers/export")).toBeUndefined();
  });

  it("is not offered to a role that may only read the report", async () => {
    // A Project Manager reads their weddings' margins and takes none away (§5.16).
    await show(<ReportScreen report="margins" />, reportsApi(weddingsMe(["PM"])));
    await screen.findByTestId("report-table");
    expect(screen.queryByTestId("report-download")).toBeNull();
  });
});
