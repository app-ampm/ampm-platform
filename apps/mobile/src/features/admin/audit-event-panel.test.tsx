import { Platform } from "react-native";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import type * as SizedWindow from "../../test/sized-window";
import { openAt } from "../../test/sized-window";
import { auditEventFixture, ok, renderWithApi, type FetchFn } from "./admin.test-utils";
import { AuditLogScreen } from "./audit-log-screen";

/* The open event beside the history, from 1280 in a browser (AHistory). Synthetic data. */

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));
jest.mock("./download-csv", () => ({ downloadCsv: jest.fn(() => true) }));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
}));

const CLIENT_ID = "018f0000-0000-7000-8000-0000000007b1";
const EVENTS = [
  auditEventFixture(),
  auditEventFixture({
    id: "018f0000-0000-7000-8000-0000000007a2",
    actorUserId: CLIENT_ID,
    action: "delete",
    entityType: "enquiry",
    before: null,
    after: { reason: "Asked twice" },
  }),
];

const { OS } = Platform;
const asked: string[] = [];
const history: FetchFn = (input) => {
  asked.push(String(input));
  return Promise.resolve(ok({ items: EVENTS, nextCursor: null }));
};

async function renderHistory(width: number): Promise<void> {
  openAt(width);
  await renderWithApi(<AuditLogScreen />, history);
  await screen.findByTestId("audit-table");
}

const panel = () => within(screen.getByTestId("audit-event-panel"));

beforeEach(() => {
  Platform.OS = "web";
  asked.length = 0;
});
afterEach(() => {
  Platform.OS = OS;
});

describe("the open event", () => {
  it("is the newest until another is picked, and stands beside the list without a sheet", async () => {
    await renderHistory(1440);
    expect(panel().getByText("Changed a colleague’s account")).toBeOnTheScreen();
    expect(panel().getByText("Status: active")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`audit-row-${EVENTS[1]?.id}`));
    expect(panel().getByText("Removed an enquiry")).toBeOnTheScreen();
    expect(panel().getByText("Asked twice")).toBeOnTheScreen();
    expect(screen.queryByTestId("audit-event-detail-content")).toBeNull();
  });

  it("leads to the record as it was kept, and to everything that person did", async () => {
    await renderHistory(1440);
    await fireEvent.press(screen.getByTestId(`audit-row-${EVENTS[1]?.id}`));
    await fireEvent.press(screen.getByTestId("audit-event-whole"));
    const sheet = within(await screen.findByTestId("audit-event-detail-content"));
    expect(sheet.getByText("The record after")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("audit-event-panel-person"));
    await waitFor(() =>
      expect(asked.some((url) => url.includes(`actorUserId=${CLIENT_ID}`))).toBe(true),
    );
  });

  it("opens on a sheet where there is no room beside the list", async () => {
    await renderHistory(1024);
    expect(screen.queryByTestId("audit-event-panel")).toBeNull();
    await fireEvent.press(screen.getByTestId(`audit-row-${EVENTS[1]?.id}`));
    expect(await screen.findByTestId("audit-event-detail-content")).toBeOnTheScreen();
  });
});
