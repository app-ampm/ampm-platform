import type { ReactNode } from "react";

import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import { AuditLogScreen } from "./audit-log-screen";
import {
  auditEventFixture,
  failure,
  meFixture,
  ok,
  renderWithApi,
  routedFetch,
  staffUserFixture,
  type FetchFn,
} from "./admin.test-utils";
import { downloadCsv } from "./download-csv";

const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: mockReplace, push: jest.fn() }),
}));

jest.mock("./download-csv", () => ({ downloadCsv: jest.fn(() => true) }));

const mockWindow = { width: 1280 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

/** Picks one kind of deed, from the pill under the title. */
async function show(name: string): Promise<void> {
  await fireEvent.press(screen.getByTestId("audit-action"));
  await fireEvent.press(await screen.findByRole("radio", { name }));
}

/** What the fixture's event reads as in the table. */
const DEED = "Changed a colleague’s account";

const MINE_ID = "018f0000-0000-7000-8000-0000000007a2";

const eventsFetch = (items = [auditEventFixture()], nextCursor: string | null = null): FetchFn =>
  routedFetch({ "/admin/audit-events": () => ok({ items, nextCursor }) });

async function renderLog(fetchImpl: FetchFn, tabBar?: ReactNode): Promise<void> {
  await renderWithApi(<AuditLogScreen tabBar={tabBar} />, fetchImpl);
}

beforeEach(() => {
  mockReplace.mockClear();
  jest.mocked(downloadCsv).mockClear();
});

describe("AuditLogScreen", () => {
  it("shows skeletons while the log loads", async () => {
    await renderLog(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("audit-loading")).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: "History" })).toBeOnTheScreen();
  });

  it("lists what was done, by whom, and which details changed", async () => {
    await renderLog(eventsFetch());
    expect(await screen.findByText(DEED)).toBeOnTheScreen();
    const table = within(screen.getByTestId("audit-table"));
    // Nobody but the team has a name here: the log holds only an id.
    expect(table.getByText("Someone with an account")).toBeOnTheScreen();
    expect(table.getByText("Status")).toBeOnTheScreen();
  });

  it("names a colleague, and calls the reader You", async () => {
    const me = meFixture();
    const mine = auditEventFixture({ id: MINE_ID, actorUserId: me.principal.userId });
    await renderLog(
      routedFetch({
        "/admin/audit-events": () => ok({ items: [auditEventFixture(), mine], nextCursor: null }),
        "/admin/staff-users": () =>
          ok({ items: [staffUserFixture({ name: "Asha Rao" })], nextCursor: null }),
        "/me": () => ok(me),
      }),
    );
    expect(await screen.findByText("Asha Rao")).toBeOnTheScreen();
    expect(await screen.findByText("You")).toBeOnTheScreen();
  });

  it("says how to reach the rest while there is more than one page", async () => {
    await renderLog(eventsFetch([auditEventFixture()], "next"));
    expect(await screen.findByText(/^These are the newest 1\./)).toBeOnTheScreen();
  });

  it("opens an event's full record (with before/after) from its row", async () => {
    await renderLog(eventsFetch());
    await fireEvent.press(
      await screen.findByLabelText(/^Someone with an account: changed a colleague/),
    );
    const sheet = within(await screen.findByTestId("audit-event-detail-content"));
    expect(sheet.getByText("5 November 2026, 18:00")).toBeOnTheScreen();
    expect(sheet.getByText("staff_user")).toBeOnTheScreen();
    expect(sheet.getByText("203.0.113.4")).toBeOnTheScreen();
    expect(sheet.getByText("Status: invited")).toBeOnTheScreen();
    expect(sheet.getByText("Status: active")).toBeOnTheScreen();
    expect(sheet.getByText("The record before")).toBeOnTheScreen();
    expect(sheet.getByText("The record after")).toBeOnTheScreen();
  });

  it("says when there are no events yet", async () => {
    await renderLog(eventsFetch([]));
    expect(await screen.findByText("Nothing here yet")).toBeOnTheScreen();
  });

  it("shows the error state when the API fails", async () => {
    await renderLog(routedFetch({ "/admin/audit-events": () => failure("internal", 500) }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("asks to sign in again once the session has ended", async () => {
    await renderLog(routedFetch({ "/admin/audit-events": () => failure("unauthenticated", 401) }));
    expect(await screen.findByText("Sign in to see the history")).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Sign in"));
    expect(mockReplace).toHaveBeenCalledWith("/sign-in");
  });

  it("refetches the log bounded by a chosen date range", async () => {
    const urls: string[] = [];
    const fetchImpl: FetchFn = (input) => {
      urls.push(String(input));
      return Promise.resolve(ok({ items: [auditEventFixture()], nextCursor: null }));
    };
    await renderLog(fetchImpl);
    expect(await screen.findByText(DEED)).toBeOnTheScreen();
    // The initial load carries no date bounds.
    expect(urls.some((url) => url.includes("from="))).toBe(false);
    await fireEvent.press(screen.getByTestId("audit-range"));
    await fireEvent.press(screen.getByTestId("audit-range-preset-last_30"));
    await waitFor(() => {
      const url = urls.find((u) => u.includes("from=") && u.includes("to="));
      expect(url).toBeDefined();
      const params = new URLSearchParams(url!.slice(url!.indexOf("?")));
      // from is the day start; to covers the whole end day (inclusive).
      expect(params.get("from")).toMatch(/T00:00:00\.000Z$/);
      expect(params.get("to")).toMatch(/T23:59:59\.999Z$/);
    });
  });

  it("narrows the history to one kind of deed, and to who signed in", async () => {
    const urls: string[] = [];
    const fetchImpl: FetchFn = (input) => {
      urls.push(String(input));
      return Promise.resolve(ok({ items: [auditEventFixture()], nextCursor: null }));
    };
    await renderLog(fetchImpl);
    expect(await screen.findByText(DEED)).toBeOnTheScreen();
    await show("Removed");
    await waitFor(() => {
      expect(urls.some((url) => url.includes("action=delete"))).toBe(true);
    });
    expect(within(screen.getByTestId("audit-action")).getByText("Removed")).toBeOnTheScreen();
    await show("Signing in");
    await waitFor(() => {
      expect(urls.some((url) => url.includes("entityType=session"))).toBe(true);
    });
  });

  const exportSnapshot = { generatedAt: "2026-11-05T18:02:00.000Z", truncated: false, filters: {} };

  it("downloads the history as it is narrowed", async () => {
    const urls: string[] = [];
    const exportFetch: FetchFn = (input) => {
      const url = String(input);
      urls.push(url);
      if (url.includes("/admin/audit-events/export")) {
        return Promise.resolve(ok({ ...exportSnapshot, rowCount: 1, rows: [auditEventFixture()] }));
      }
      return Promise.resolve(ok({ items: [auditEventFixture()], nextCursor: null }));
    };
    await renderLog(exportFetch);
    expect(await screen.findByText(DEED)).toBeOnTheScreen();
    await show("Removed");
    await waitFor(() => expect(urls.some((url) => url.includes("action=delete"))).toBe(true));
    await fireEvent.press(screen.getByTestId("audit-export"));
    expect(await screen.findByText("Downloaded 1 row")).toBeOnTheScreen();
    expect(jest.mocked(downloadCsv)).toHaveBeenCalledWith(
      "audit-log.csv",
      expect.stringContaining("When (UTC)"),
    );
    // The export must request the currently-filtered set, not the whole log.
    expect(urls.find((url) => url.includes("/admin/audit-events/export"))).toContain(
      "action=delete",
    );
  });

  it("guides the user to the web when a file cannot be saved (native)", async () => {
    jest.mocked(downloadCsv).mockReturnValueOnce(false);
    const exportFetch: FetchFn = (input) =>
      Promise.resolve(
        String(input).includes("/admin/audit-events/export")
          ? ok({ ...exportSnapshot, rowCount: 1, rows: [auditEventFixture()] })
          : ok({ items: [auditEventFixture()], nextCursor: null }),
      );
    await renderLog(exportFetch);
    expect(await screen.findByText(DEED)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("audit-export"));
    expect(await screen.findByText("Download this from the website version")).toBeOnTheScreen();
    expect(screen.queryByText("Downloaded 1 row")).toBeNull();
  });

  it("shows an error toast when the export request fails", async () => {
    const exportFetch: FetchFn = (input) =>
      String(input).includes("/admin/audit-events/export")
        ? Promise.resolve(failure("internal", 500))
        : Promise.resolve(ok({ items: [auditEventFixture()], nextCursor: null }));
    await renderLog(exportFetch);
    expect(await screen.findByText(DEED)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("audit-export"));
    expect(await screen.findByText("We couldn’t download the history")).toBeOnTheScreen();
    expect(jest.mocked(downloadCsv)).not.toHaveBeenCalled();
  });
});
