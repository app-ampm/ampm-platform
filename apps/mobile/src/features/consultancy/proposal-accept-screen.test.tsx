import type { HotelProposalClientView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import {
  DECISION_ROUTE,
  DEPOSIT,
  ENQUIRY_DETAIL,
  ENQUIRY_ID,
  fail,
  fakeApi,
  HOTEL,
  HOTEL_ID,
  ok,
  page,
  PROPOSAL_ID,
  SHARED_PROPOSAL,
  type FakeCall,
  type FakeResponse,
} from "./consultancy.fixtures";
import { ProposalAcceptScreen } from "./proposal-accept-screen";

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
  canGoBack: jest.fn(() => true),
};
jest.mock("expo-router", () => ({ useIsFocused: () => true, useRouter: () => mockRouter }));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const ENQUIRY_PATH = `GET /consultancy/enquiries/${ENQUIRY_ID}`;
const PROPOSAL_ROUTE = `GET /consultancy/proposals/${PROPOSAL_ID}`;

const acceptApi = (
  proposal: HotelProposalClientView = SHARED_PROPOSAL,
  overrides: Readonly<Record<string, FakeResponse>> = {},
  calls: FakeCall[] = [],
): typeof fetch =>
  fakeApi(
    {
      [PROPOSAL_ROUTE]: ok(proposal),
      [ENQUIRY_PATH]: ok(ENQUIRY_DETAIL),
      [`${ENQUIRY_PATH}/milestones`]: ok(page([])),
      [`GET /hotels/${HOTEL_ID}`]: ok(HOTEL),
      [DECISION_ROUTE]: ok({ ...proposal, status: "accepted" }),
      ...overrides,
    },
    calls,
  );

const show = (fetchImpl: typeof fetch) =>
  renderWithApi(<ProposalAcceptScreen proposalId={PROPOSAL_ID} />, fetchImpl);

const decisions = (calls: readonly FakeCall[]) =>
  calls.filter(({ route }) => route === DECISION_ROUTE);

beforeEach(() => {
  jest.clearAllMocks();
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("ProposalAcceptScreen", () => {
  it("asks about this hotel, these dates and this price, and says what a yes sets going", async () => {
    await show(acceptApi(SHARED_PROPOSAL, { [`${ENQUIRY_PATH}/milestones`]: ok(page([DEPOSIT])) }));
    expect(await screen.findByText("Book The Lake Pavilion?")).toBeOnTheScreen();
    expect(await screen.findByText(/^12 to 14 February 2027, for /)).toHaveTextContent(
      "12 to 14 February 2027, for ₹70,50,000 before taxes",
    );
    expect(screen.getByText("80 rooms, on these terms")).toBeOnTheScreen();
    expect(await screen.findByText("By 15 January")).toBeOnTheScreen();
    expect(screen.getByText("You pay the deposit, ₹10,00,000")).toBeOnTheScreen();
    expect(screen.getByText("Your answer stands")).toBeOnTheScreen();
  });

  it("records one yes, however often it is pressed, and opens the enquiry", async () => {
    const calls: FakeCall[] = [];
    const api = acceptApi(SHARED_PROPOSAL, {}, calls);
    let answer = (): void => undefined;
    // The answer is held on its way to AMPM until the test lets it through.
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    await show(async (input, init) => {
      const response = await api(input, init);
      if (init?.method === "POST") await held;
      return response;
    });
    const yes = await screen.findByRole("button", { name: "Yes, book it" });
    expect(decisions(calls)).toHaveLength(0);
    await fireEvent.press(yes);
    await waitFor(() => expect(screen.getByTestId("accept-yes")).toBeBusy());
    await fireEvent.press(screen.getByTestId("accept-yes"));
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
    answer();
    await waitFor(() =>
      expect(mockRouter.dismissTo).toHaveBeenCalledWith({
        pathname: "/portal/requests/[id]",
        params: { id: ENQUIRY_ID },
      }),
    );
    expect(decisions(calls)).toEqual([{ route: DECISION_ROUTE, body: { decision: "accepted" } }]);
    expect(await screen.findByText("You said yes. We’re booking it.")).toBeOnTheScreen();
  });

  it("goes back to the proposal without answering", async () => {
    const calls: FakeCall[] = [];
    await show(acceptApi(SHARED_PROPOSAL, {}, calls));
    await fireEvent.press(await screen.findByRole("button", { name: "Not yet" }));
    expect(mockRouter.back).toHaveBeenCalled();
    mockRouter.canGoBack.mockReturnValueOnce(false);
    await fireEvent.press(screen.getByRole("button", { name: "Not yet" }));
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: "/portal/proposals/[id]",
      params: { id: PROPOSAL_ID },
    });
    expect(decisions(calls)).toHaveLength(0);
  });

  it("stays on the question when the yes does not reach AMPM", async () => {
    await show(acceptApi(SHARED_PROPOSAL, { [DECISION_ROUTE]: fail(500, "internal") }));
    await fireEvent.press(await screen.findByRole("button", { name: "Yes, book it" }));
    expect(await screen.findByText("Your answer didn’t reach us. Try again.")).toBeOnTheScreen();
    expect(mockRouter.dismissTo).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Yes, book it" })).toBeEnabled();
  });

  it.each([
    ["expired", { validUntil: "2026-12-01" }, "It has expired. Ask us to bring it up to date."],
    [
      "answered",
      { status: "accepted" as const },
      "You’ve answered it already, or a newer version took its place.",
    ],
  ])("offers no yes on an %s version", async (_, patch, line) => {
    await show(acceptApi({ ...SHARED_PROPOSAL, ...patch }));
    expect(await screen.findByTestId("accept-closed")).toBeOnTheScreen();
    expect(screen.getByText(line)).toBeOnTheScreen();
    expect(screen.queryByTestId("accept-yes")).toBeNull();
  });

  it("shows its shapes while it loads, and says when there is no such proposal or no signal", async () => {
    await show(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("accept-loading", { includeHiddenElements: true })).toBeOnTheScreen();
    await screen.unmount();
    await show(acceptApi(SHARED_PROPOSAL, { [PROPOSAL_ROUTE]: fail(404, "not_found") }));
    expect(await screen.findByText("We can’t find this proposal")).toBeOnTheScreen();
    await screen.unmount();
    await show(() => Promise.reject(new Error("no network")));
    expect(await screen.findByText(uiCopy.offline.title)).toBeOnTheScreen();
  });

  it("asks the same beside the hotel at a desk", async () => {
    mockWindow.width = 1440;
    await show(acceptApi());
    expect(await screen.findByText("Book The Lake Pavilion?")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Yes, book it" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Back to the proposal" }));
    expect(mockRouter.back).toHaveBeenCalled();
  });
});
