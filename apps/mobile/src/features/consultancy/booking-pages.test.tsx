import type { BookingMilestoneClientView, BookingMilestoneType } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import type * as RouterStub from "../portal/portal.test-router";
import { fireEvent, screen, within } from "../../test/render";
import { clientMe } from "../hotels/hotels.test-utils";
import {
  DEPOSIT,
  ENQUIRY,
  ENQUIRY_DETAIL,
  ENQUIRY_ID,
  enquiryDetailApi,
  ok,
  page,
  PROPOSAL_ID,
  SHARED_PROPOSAL,
  type FakeResponse,
} from "./consultancy.fixtures";
import { RequestDetailScreen } from "./request-detail-screen";

/* The enquiry after a yes: AMPM books the hotel (ABooking), then it is booked (ABooked). */

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  canGoBack: () => true,
};
jest.mock("expo-router", () => ({
  ...jest
    .requireActual<typeof RouterStub>("../portal/portal.test-router")
    .expoRouterStub({ push: (href) => mockRouter.push(href) }),
  useRouter: () => mockRouter,
}));

const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const WIDTHS = [
  ["on a phone", 390],
  ["at a desk", 1440],
] as const;
const ENQUIRY_ROUTE = `GET /consultancy/enquiries/${ENQUIRY_ID}`;
const OTHER_ID = "018f0000-0000-7000-8000-0000000000e7";

const stepId = (last: number) => `018f0000-0000-7000-8000-0000000000a${last}`;
const milestone = (
  milestoneType: BookingMilestoneType,
  over: Partial<BookingMilestoneClientView>,
): BookingMilestoneClientView => {
  const { amount: _amount, ...rest } = DEPOSIT;
  return { ...rest, milestoneType, ...over };
};
const STEPS = [
  milestone("hold_placed", {
    id: stepId(2),
    status: "done",
    completedAt: "2026-12-20T09:00:00.000Z",
  }),
  milestone("contract_signed", {
    id: stepId(3),
    dueAt: "2027-01-08T00:00:00.000Z",
  }),
  milestone("advance_paid", {}),
];
const ACCEPTED = {
  ...SHARED_PROPOSAL,
  status: "accepted" as const,
  decidedAt: "2026-12-19T09:00:00.000Z",
};

const show = (
  enquiry: Partial<typeof ENQUIRY_DETAIL>,
  extra: Readonly<Record<string, FakeResponse>> = {},
) => {
  setAccessToken("signed-in-token");
  return renderWithApi(
    <RequestDetailScreen enquiryId={ENQUIRY_ID} />,
    enquiryDetailApi({
      "GET /me": ok(clientMe(["hotel_assistance"])),
      "GET /consultancy/enquiries": ok(page([])),
      [ENQUIRY_ROUTE]: ok({ ...ENQUIRY_DETAIL, ...enquiry }),
      [`${ENQUIRY_ROUTE}/proposals`]: ok(page([ACCEPTED])),
      [`${ENQUIRY_ROUTE}/milestones`]: ok(page(STEPS)),
      ...extra,
    }),
  );
};
const YES = { status: "client_decision", proposalAnswer: "accepted" } as const;
const BOOKED = { status: "confirmed", outcome: "booked" } as const;

beforeEach(() => {
  jest.clearAllMocks();
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("the enquiry once the family has said yes", () => {
  it.each(WIDTHS)("follows the booking, with what is next for them, %s", async (_, width) => {
    mockWindow.width = width;
    await show(YES);
    expect(
      await screen.findByText(
        "You said yes on 19 December. We’re booking it for 12 to 14 February 2027.",
      ),
    ).toBeOnTheScreen();
    const next = within(await screen.findByTestId("next-for-you"));
    expect(next.getByText("Next for you, by 8 January")).toBeOnTheScreen();
    expect(next.getByText("Sign the contract")).toBeOnTheScreen();
    expect(screen.getByText("Rooms and venues held")).toBeOnTheScreen();
    expect(screen.getByText("12 February, your first night")).toBeOnTheScreen();
    // Who the family pays is not decided, so no amount is named that the API did not send (W-14).
    expect(screen.queryByText(/₹10,00,000/)).toBeNull();
    expect(screen.queryByTestId("proposal-accept")).toBeNull();
  });

  it("opens the proposal they said yes to", async () => {
    await show(YES);
    await fireEvent.press(await screen.findByRole("link", { name: /^Proposal, version 2/ }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/proposals/[id]",
      params: { id: PROPOSAL_ID },
    });
  });

  it("names another hotel still being asked for the same nights", async () => {
    const other = { ...ENQUIRY, id: OTHER_ID, status: "awaiting_hotel" as const };
    await show(YES, { "GET /consultancy/enquiries": ok(page([other])) });
    expect(await screen.findByText(/^You’re still asking /)).toBeOnTheScreen();
  });

  it("says so when nothing is theirs to do for now", async () => {
    const waits = [milestone("confirmed", {})];
    await show(YES, { [`${ENQUIRY_ROUTE}/milestones`]: ok(page(waits)) });
    expect(await screen.findByText("Nothing for you to do now")).toBeOnTheScreen();
    expect(screen.queryByTestId("next-for-you")).toBeNull();
  });
});

describe("the enquiry of a booked hotel", () => {
  it.each(WIDTHS)("says what is booked, how long to go and what is left, %s", async (_, width) => {
    mockWindow.width = width;
    await show(BOOKED);
    expect(
      await screen.findByRole("header", { name: "The Lake Pavilion is booked" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("53 days to go")).toBeOnTheScreen();
    expect(screen.getByLabelText("Nights: 12 to 14 February")).toBeOnTheScreen();
    const left = within(await screen.findByTestId("left-to-do"));
    expect(left.getByText("Two things left")).toBeOnTheScreen();
    expect(left.getByText("Pay the deposit")).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-withdraw")).toBeNull();
  });

  it("offers the rest of the planning only to a family AMPM isn't planning for", async () => {
    await show(BOOKED);
    expect(await screen.findByTestId("plan-the-rest")).toBeOnTheScreen();
    await screen.unmount();
    await show({ ...BOOKED, projectId: "018f0000-0000-7000-8000-0000000000f7" });
    expect(await screen.findByTestId("left-to-do")).toBeOnTheScreen();
    expect(screen.queryByTestId("plan-the-rest")).toBeNull();
  });

  it("says the hotel's name once where there is no photograph of it", async () => {
    await show(BOOKED);
    const top = within(await screen.findByTestId("booked-top"));
    expect(top.getByText("The Lake Pavilion is booked")).toBeOnTheScreen();
    expect(top.queryByText("The Lake Pavilion")).toBeNull();
  });

  it("leaves the list out once everything is done", async () => {
    const done = STEPS.map((step) => ({ ...step, status: "done" as const }));
    await show(BOOKED, { [`${ENQUIRY_ROUTE}/milestones`]: ok(page(done)) });
    expect(await screen.findByText("What you asked for")).toBeOnTheScreen();
    expect(screen.queryByTestId("left-to-do")).toBeNull();
  });
});
