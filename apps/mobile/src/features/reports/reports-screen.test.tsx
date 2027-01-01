import { GUESTS_FEATURE, WEDDING_DAY_FEATURE, WEDDINGS_FEATURE } from "@ampm/core";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { renderWithApi, TODAY, weddingsMe } from "../weddings/weddings.test-utils";
import { ReportsDoor } from "./reports-door";
import { ReportsScreen } from "./reports-screen";
import { reportsApi } from "./reports.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const REPORTS = "/projects-admin/reports";
/** A report on the page: drawn at the left with its bars, or a row under "Other reports". */
const card = async (report: string) => within(await screen.findByTestId(`report-card-${report}`));
const NOT_THEIRS = /margin|we keep|costs us|only the team|leave us/i;

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the reports a person has (AReports, TW-83, D-342)", () => {
  it.each([1440, 390])("title each with what its numbers show, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(<ReportsScreen />, reportsApi(weddingsMe(["SA"])).fetch);
    const weddings = await card("weddings");
    expect(weddings.getByText("One of two weddings has something late")).toBeOnTheScreen();
    expect(weddings.getByLabelText("Tasks late: 1")).toBeOnTheScreen();
    expect((await card("leads")).getByLabelText("New: 3")).toBeOnTheScreen();
    const others = within(screen.getByTestId("other-reports"));
    expect(await others.findByText(/in three days/)).toBeOnTheScreen();
    expect(await others.findByText(/chosen have signed/)).toBeOnTheScreen();
    expect(await others.findByText(/1 in 4 requests/)).toBeOnTheScreen();
    expect(await others.findByLabelText(/Open the report: What families pay$/)).toBeOnTheScreen();
  });

  it("keep the margins in the panel that says only the team sees them", async () => {
    await renderWithApi(<ReportsScreen />, reportsApi(weddingsMe(["FA"])).fetch);
    const margins = await card("margins");
    expect(margins.getByText("One wedding is under our 18% margin")).toBeOnTheScreen();
    expect(margins.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(margins.getByLabelText("Ananya & Kabir: 16.1%, under")).toBeOnTheScreen();
    expect((await card("budgets")).getByLabelText("Approved: ₹40,00,000")).toBeOnTheScreen();
  });

  it.each(["SM", "VC", "HT", "RG", "HL"] as const)(
    "give %s, who may not see a margin, no box, no row and no hint of one",
    async (role) => {
      const features = [WEDDINGS_FEATURE, GUESTS_FEATURE, WEDDING_DAY_FEATURE];
      const api = reportsApi(weddingsMe([role], { features }));
      await renderWithApi(<ReportsScreen />, api.fetch);
      expect((await screen.findAllByTestId(/^report-card-[a-z-]+$/)).length).toBeGreaterThan(0);
      await waitFor(() =>
        expect(screen.queryAllByTestId(/^report-card-.+-loading$/)).toHaveLength(0),
      );
      expect(screen.queryAllByText(NOT_THEIRS)).toEqual([]);
      expect(screen.queryAllByLabelText(NOT_THEIRS)).toEqual([]);
      expect(api.sent.some(({ path }) => path.endsWith("/margins"))).toBe(false);
    },
  );

  it("say what a file leaves out to whoever may take one, and to nobody else", async () => {
    await renderWithApi(<ReportsScreen />, reportsApi(weddingsMe(["FA"])).fetch);
    expect(await screen.findByTestId("reports-left-out")).toBeOnTheScreen();
    await screen.unmount();
    // Sales reads what it has here, and takes none of it away (§5.16).
    await renderWithApi(<ReportsScreen />, reportsApi(weddingsMe(["SM"])).fetch);
    await card("weddings");
    expect(screen.queryByTestId("reports-left-out")).toBeNull();
  });

  it("have the guests' among them once guests are switched on, for the RSVP team too", async () => {
    const features = [WEDDINGS_FEATURE, GUESTS_FEATURE];
    await renderWithApi(<ReportsScreen />, reportsApi(weddingsMe(["RG"], { features })).fetch);
    const guests = await card("guests");
    expect(guests.getByText("Three of 12 households have still to answer")).toBeOnTheScreen();
    expect(guests.getByLabelText("Coming: 22")).toBeOnTheScreen();
    expect(screen.queryByTestId("report-card-weddings")).toBeNull();
  });

  it("have the two on running and closing weddings once the wedding day is on (D-430)", async () => {
    const features = [WEDDINGS_FEATURE, WEDDING_DAY_FEATURE];
    const api = reportsApi(weddingsMe(["HL"], { features }));
    await renderWithApi(<ReportsScreen />, api.fetch);
    const functions = await card("functions");
    expect(functions.getByText("Two of five functions to come are ready")).toBeOnTheScreen();
    expect(functions.getByLabelText("Last sheet not sent: 3")).toBeOnTheScreen();
    expect(screen.queryByTestId("report-card-closing")).toBeNull();
    await screen.unmount();
    await renderWithApi(<ReportsScreen />, reportsApi(weddingsMe(["FA"], { features })).fetch);
    const closing = await card("closing");
    expect(closing.getByText("Two of five weddings have something open")).toBeOnTheScreen();
    // What they left stands on the report's own page, in the panel that says who sees it.
    expect(closing.queryByText(/16.1%/)).toBeNull();
    expect(screen.queryByTestId("report-card-functions")).toBeNull();
  });

  it("ask only for the reports the role has", async () => {
    const api = reportsApi(weddingsMe(["VC"]));
    await renderWithApi(<ReportsScreen />, api.fetch);
    await card("vendors");
    const asked = api.sent.map(({ path }) => path).filter((path) => path.includes("/reports/"));
    expect(asked).toEqual([`${REPORTS}/vendors`]);
    expect(screen.queryByTestId("report-card-margins")).toBeNull();
    expect(screen.queryByTestId("report-card-leads")).toBeNull();
  });

  it("open the whole report from its row or its heading", async () => {
    await renderWithApi(<ReportsScreen />, reportsApi(weddingsMe(["SA"])).fetch);
    await fireEvent.press(await screen.findByLabelText(/Open the report: What families pay$/));
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { report: "budgets" } }),
    );
    await fireEvent.press(await screen.findByTestId("report-open-leads"));
    expect(mockPush).toHaveBeenLastCalledWith("/leads/funnel");
  });

  it("leave the others standing when one can't be read, or has nothing in it", async () => {
    const nothing = { vendors: 0, chosen: 0, signed: 0, withLate: 0, latePayments: 0 };
    const api = reportsApi(weddingsMe(["FA"]), {
      [`${REPORTS}/budgets`]: () => failure("internal", 500, "no"),
      [`${REPORTS}/vendors`]: () =>
        ok({ summary: nothing, items: [], nextCursor: null, truncated: false }),
    });
    await renderWithApi(<ReportsScreen />, api.fetch);
    expect((await card("vendors")).getByText("No vendors here yet")).toBeOnTheScreen();
    await waitFor(() => expect(screen.getByTestId("report-card-budgets")).toBeOnTheScreen());
    expect((await card("margins")).getByText(/under our 18% margin/)).toBeOnTheScreen();
  });

  it("say so to a role with no report, and while weddings are switched off", async () => {
    await renderWithApi(<ReportsScreen />, reportsApi(weddingsMe(["CD"])).fetch);
    expect(await screen.findByTestId("reports-forbidden")).toBeOnTheScreen();
    await screen.unmount();
    await renderWithApi(<ReportsScreen />, reportsApi(weddingsMe(["SA"], { features: [] })).fetch);
    expect(await screen.findByTestId("reports-off")).toBeOnTheScreen();
  });

  it("offer to sign in again once the session has ended", async () => {
    const api = reportsApi(weddingsMe(["SA"]), {
      "/me": () => failure("unauthenticated", 401, "no"),
    });
    await renderWithApi(<ReportsScreen />, api.fetch);
    expect(await screen.findByText("Sign in to see the reports")).toBeOnTheScreen();
  });
});

describe("the way to the reports from Finance on a phone", () => {
  it("is there for whoever has a report, and for nobody while weddings are off", async () => {
    await renderWithApi(<ReportsDoor />, reportsApi(weddingsMe(["FA"])).fetch);
    await fireEvent.press(await screen.findByTestId("finance-reports"));
    expect(mockPush).toHaveBeenLastCalledWith("/finance/reports");
    await screen.unmount();
    const off = reportsApi(weddingsMe(["FA"], { features: [] }));
    await renderWithApi(<ReportsDoor />, off.fetch);
    await waitFor(() => expect(off.sent.length).toBeGreaterThan(0));
    expect(screen.queryByTestId("finance-reports")).toBeNull();
  });
});
