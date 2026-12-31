import type { ReactNode } from "react";
import { Text } from "react-native";

import { uiCopy } from "@ampm/ui";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { clientMe } from "../hotels/hotels.test-utils";
import {
  CLOSED_ENQUIRY,
  CLOSED_ENQUIRY_ID,
  ENQUIRY,
  ENQUIRY_ID,
  fail,
  fakeApi,
  HOTEL,
  HOTEL_ID,
  ok,
  OTHER_HOTEL_ID,
  page,
  type FakeCall,
  type FakeResponse,
} from "./consultancy.fixtures";
import { RequestsListScreen } from "./requests-list-screen";

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: jest.fn(() => true),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const LIST = "GET /consultancy/enquiries";
const DRAFT_ID = "018f0000-0000-7000-8000-0000000000e3";
const DRAFT = { ...ENQUIRY, id: DRAFT_ID, status: "draft" as const, submittedAt: null };
const ASKED_ID = "018f0000-0000-7000-8000-0000000000e4";
const ASKED = { ...ENQUIRY, id: ASKED_ID, status: "awaiting_hotel" as const, answerBy: null };
const SOONER_ID = "018f0000-0000-7000-8000-0000000000e5";
/** A proposal that waits for the client until 9 January. */
const WAITING = { ...ENQUIRY, answerBy: "2027-01-09" };

/** The client's enquiries, newest first, and the hotels and proposals behind them. */
const listApi = (
  items: readonly unknown[],
  routes: Readonly<Record<string, FakeResponse>> = {},
  calls: FakeCall[] = [],
): typeof fetch =>
  fakeApi(
    {
      [LIST]: ok(page(items)),
      [`GET /hotels/${HOTEL_ID}`]: ok(HOTEL),
      "GET /hotels/saved": ok(page([])),
      ...routes,
    },
    calls,
  );

async function renderList(fetchImpl: typeof fetch, tabBar?: ReactNode): Promise<void> {
  await renderWithApi(<RequestsListScreen tabBar={tabBar} />, fetchImpl);
}

beforeEach(() => {
  jest.clearAllMocks();
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("RequestsListScreen", () => {
  it("shows the loading rows while the enquiries are pending", async () => {
    await renderList(() => new Promise<Response>(() => {}));
    expect(screen.getByText("My enquiries")).toBeOnTheScreen();
    expect(screen.getByTestId("requests-loading")).toBeOnTheScreen();
  });

  it("lists each enquiry with its hotel, how far it has come and where it stands", async () => {
    await renderList(listApi([ASKED, CLOSED_ENQUIRY]));
    expect(await screen.findByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(screen.getByLabelText("Hotel checking, current step")).toBeOnTheScreen();
    expect(screen.getByTestId(`request-${ASKED_ID}`)).toHaveTextContent(
      /The hotel is checking your dates. We asked on 3 November./,
    );
    // The second hotel is out of reach (404): the enquiry still names it, and says how it closed.
    expect(screen.getByText("The Amber Court")).toBeOnTheScreen();
    expect(screen.getByText("They aren’t free on your dates.")).toBeOnTheScreen();
  });

  it.each([
    ["on a phone", 390],
    ["at a desk", 1440],
  ])("puts what needs an answer first, the soonest day at the top, %s", async (_where, width) => {
    mockWindow.width = width;
    const sooner = { ...WAITING, id: SOONER_ID, answerBy: "2026-12-28" };
    await renderList(listApi([ASKED, WAITING, CLOSED_ENQUIRY, sooner]));
    await screen.findByTestId(`request-${ASKED_ID}`);
    const rows = screen.getAllByTestId(/^request-018f/).map((row) => row.props.testID);
    expect(rows).toEqual(
      [SOONER_ID, ENQUIRY_ID, ASKED_ID, CLOSED_ENQUIRY_ID].map((id) => `request-${id}`),
    );
  });

  it("puts the one whose answer is wanted first on the page's one ivory card", async () => {
    await renderList(listApi([ASKED, WAITING]));
    const lead = await screen.findByTestId(`request-${ENQUIRY_ID}`);
    expect(lead.props.className).toContain("on-ivory");
    expect(lead).toHaveTextContent(/Read the proposal and decide by 9.January./);
    expect(screen.getByTestId(`request-${ASKED_ID}`).props.className).not.toContain("on-ivory");
  });

  it("no longer asks for an answer once the offer's day is over (D-282)", async () => {
    await renderList(listApi([{ ...ENQUIRY, answerBy: "2026-12-20" }]));
    const enquiry = await screen.findByTestId(`request-${ENQUIRY_ID}`);
    expect(enquiry).toHaveTextContent(
      /The hotel held its price until 20 December. We can ask for a new one./,
    );
    expect(enquiry).not.toHaveTextContent(/decide by/);
    expect(enquiry.props.className).not.toContain("on-ivory");
  });

  it("keeps what is closed apart, under a word that says so", async () => {
    await renderList(listApi([ENQUIRY]));
    expect(await screen.findByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(screen.queryByText("Settled")).toBeNull();
    await screen.unmount();
    await renderList(listApi([CLOSED_ENQUIRY]));
    expect(await screen.findByRole("header", { name: "Settled" })).toBeOnTheScreen();
  });

  it("opens an enquiry from its hotel's name, which reads with the stay", async () => {
    await renderList(listApi([WAITING]));
    const row = await screen.findByRole("link", {
      name: "The Lake Pavilion, 12 to 14 February, 300 guests, 80 rooms",
    });
    await fireEvent.press(row);
    expect(mockRouter.push).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY_ID}`);
  });

  it("starts a new enquiry from the list's foot", async () => {
    await renderList(listApi([ENQUIRY]));
    await fireEvent.press(screen.getByRole("link", { name: "Ask another hotel" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/portal/requests/new");
  });

  it("offers the hotels when nothing has been asked yet", async () => {
    await renderList(listApi([]));
    expect(await screen.findByText("You haven’t asked a hotel yet")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Look at hotels" }));
    expect(mockRouter.push).toHaveBeenCalledWith("/hotels");
  });

  it("loads the next page on demand", async () => {
    const first = { items: [ENQUIRY], nextCursor: "next" };
    await renderList(listApi([], { [LIST]: ok(first) }));
    expect(await screen.findByTestId("requests-load-more")).toBeOnTheScreen();
  });

  it("shows the offline state on a network failure", async () => {
    await renderList(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("asks the person to sign in when the session is missing", async () => {
    await renderList(fakeApi({ [LIST]: fail(401, "unauthenticated", "Sign in") }));
    expect(await screen.findByText("Sign in to see your enquiries")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(mockRouter.replace).toHaveBeenCalledWith("/sign-in");
  });

  it("offers the plans to a client without one, with nothing to retry (D-266)", async () => {
    await renderList(fakeApi({ [LIST]: fail(404, "not_found") }));
    expect(await screen.findByText("Ask hotels once you have a plan")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: uiCopy.retry })).toBeNull();
    expect(screen.queryByRole("link", { name: "Ask another hotel" })).toBeNull();
    await fireEvent.press(screen.getByRole("link", { name: "See plans" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/portal");
  });

  it("shows the retryable error state when the list fails", async () => {
    await renderList(fakeApi({ [LIST]: fail(500, "internal") }));
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("draws the tab bar the route supplies", async () => {
    await renderList(() => new Promise<Response>(() => {}), <Text testID="tab-bar">Tabs</Text>);
    expect(screen.getByTestId("tab-bar")).toBeOnTheScreen();
  });
});

describe("RequestsListScreen at a desk", () => {
  beforeEach(() => {
    mockWindow.width = 1440;
  });

  const card = async (id: string) => within(await screen.findByTestId(`request-${id}`));

  it("shows how far each enquiry has come, and the day an answer is due", async () => {
    await renderList(listApi([WAITING]));
    const enquiry = await card(ENQUIRY_ID);
    expect(await enquiry.findByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(enquiry.getByLabelText("Proposal, done")).toBeOnTheScreen();
    expect(enquiry.getByLabelText("Your yes, current step")).toBeOnTheScreen();
    await fireEvent.press(
      enquiry.getByRole("link", { name: "Read the proposal, The Lake Pavilion" }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY_ID}`);
  });

  it("reads each day from the list itself, with no further request for the offer", async () => {
    const calls: FakeCall[] = [];
    await renderList(listApi([ASKED, WAITING], {}, calls));
    const enquiry = await card(ASKED_ID);
    expect(
      await enquiry.findByRole("link", { name: "See the details, The Lake Pavilion" }),
    ).toBeOnTheScreen();
    expect(calls.some(({ route }) => route.endsWith("/proposals"))).toBe(false);
  });

  it("finishes a draft, and asks again about other dates", async () => {
    await renderList(listApi([DRAFT, CLOSED_ENQUIRY]));
    const draft = await card(DRAFT_ID);
    // Neither has steps to show: one was never sent, the other is over.
    expect(draft.queryByLabelText(/current step/)).toBeNull();
    await fireEvent.press(draft.getByTestId(`request-action-${DRAFT_ID}`));
    expect(mockRouter.push).toHaveBeenLastCalledWith({
      pathname: "/portal/requests/new",
      params: { draftId: DRAFT_ID },
    });
    const closed = await card(CLOSED_ENQUIRY_ID);
    expect(closed.getByText("They aren’t free on your dates.")).toBeOnTheScreen();
    await fireEvent.press(closed.getByRole("link", { name: "Try other dates, The Amber Court" }));
    expect(mockRouter.push).toHaveBeenLastCalledWith({
      pathname: "/portal/requests/new",
      params: { hotelId: OTHER_HOTEL_ID },
    });
  });

  it("opens the enquiry from the hotel's name", async () => {
    await renderList(listApi([ENQUIRY]));
    const enquiry = await card(ENQUIRY_ID);
    await enquiry.findByText("The Lake Pavilion");
    await fireEvent.press(enquiry.getByTestId(`request-open-${ENQUIRY_ID}`));
    expect(mockRouter.push).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY_ID}`);
  });

  it("is an area of its own: none of the hotel pages' tabs, no way back and one new enquiry", async () => {
    await renderList(listApi([ENQUIRY], { "GET /me": ok(clientMe(["hotel_assistance"])) }));
    await card(ENQUIRY_ID);
    expect(screen.queryByTestId("discovery-tabs")).toBeNull();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    // One way to a new one: beside the title, where a phone has it at the list's foot.
    expect(screen.getAllByTestId("request-new")).toHaveLength(1);
  });
});
