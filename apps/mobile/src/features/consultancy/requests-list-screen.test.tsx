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

  it("lists each enquiry with its hotel, stay, party and a status chip", async () => {
    await renderList(listApi([ASKED, CLOSED_ENQUIRY]));
    expect(await screen.findByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(screen.getByText("12 to 14 February, 300 guests, 80 rooms")).toBeOnTheScreen();
    expect(screen.getByText("Asked hotel")).toBeOnTheScreen();
    expect(screen.getAllByText("3 Nov")).toHaveLength(2);
    // The second hotel is out of reach (404): the enquiry still names it, and says how it closed.
    expect(screen.getByText("The Amber Court")).toBeOnTheScreen();
    expect(screen.getByText("28 February to 2 March, 1 guest")).toBeOnTheScreen();
    expect(screen.getByText("Not free")).toBeOnTheScreen();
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

  it("says in gold which one needs an answer, and by when", async () => {
    await renderList(listApi([WAITING]));
    const chip = await screen.findByLabelText("Needs your answer by 9 Jan");
    expect(chip.props.className).toContain("bg-brand");
    // The day to answer by stands where the others say when they last moved.
    expect(screen.queryByText("3 Nov")).toBeNull();
  });

  it("no longer asks for an answer once the offer's day is over (D-282)", async () => {
    await renderList(listApi([{ ...ENQUIRY, answerBy: "2026-12-20" }]));
    expect(await screen.findByText("Expired")).toBeOnTheScreen();
    expect(screen.queryByText(/Needs your answer/)).toBeNull();
  });

  it("keeps what is closed apart, under a word that says so", async () => {
    await renderList(listApi([ENQUIRY]));
    expect(await screen.findByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(screen.queryByText("Settled")).toBeNull();
    await screen.unmount();
    await renderList(listApi([CLOSED_ENQUIRY]));
    expect(await screen.findByRole("header", { name: "Settled" })).toBeOnTheScreen();
  });

  it("opens an enquiry from its row, which reads as one line", async () => {
    await renderList(listApi([WAITING]));
    const row = await screen.findByRole("link", {
      name: "The Lake Pavilion, Needs your answer by 9 Jan, 12 to 14 February, 300 guests, 80 rooms, updated 3 Nov",
    });
    await fireEvent.press(row);
    expect(mockRouter.push).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY_ID}`);
  });

  it("starts a new enquiry from its header", async () => {
    await renderList(listApi([ENQUIRY]));
    await fireEvent.press(screen.getByRole("link", { name: "New enquiry" }));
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
    expect(screen.queryByRole("link", { name: "New enquiry" })).toBeNull();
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
    expect(
      await enquiry.findByText("They have your dates. Read the proposal and decide by 9 Jan."),
    ).toBeOnTheScreen();
    await fireEvent.press(
      enquiry.getByRole("link", { name: "Read the proposal, The Lake Pavilion" }),
    );
    expect(mockRouter.push).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY_ID}`);
  });

  it("says a finished offer is no longer held, instead of a day to decide by (D-282)", async () => {
    await renderList(listApi([{ ...ENQUIRY, answerBy: "2026-12-20" }]));
    const enquiry = await card(ENQUIRY_ID);
    expect(
      await enquiry.findByText("The hotel held its price until 20 Dec. We can ask for a new one."),
    ).toBeOnTheScreen();
    expect(enquiry.queryByText(/decide by/)).toBeNull();
  });

  it("reads each day from the list itself, with no further request for the offer", async () => {
    const calls: FakeCall[] = [];
    await renderList(listApi([ASKED, WAITING], {}, calls));
    const enquiry = await card(ASKED_ID);
    expect(await enquiry.findByText("We asked on 3 Nov.")).toBeOnTheScreen();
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
    await fireEvent.press(enquiry.getByRole("link", { name: "The Lake Pavilion" }));
    expect(mockRouter.push).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY_ID}`);
  });

  it("is an area of its own: none of the hotel pages' tabs, no way back and no phone button", async () => {
    await renderList(listApi([ENQUIRY], { "GET /me": ok(clientMe(["hotel_assistance"])) }));
    await card(ENQUIRY_ID);
    expect(screen.queryByTestId("discovery-tabs")).toBeNull();
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    expect(screen.queryByTestId("request-new")).toBeNull();
  });
});
