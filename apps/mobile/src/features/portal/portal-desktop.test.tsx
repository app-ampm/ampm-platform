import type { DestinationBrowseItem, HotelEnquiryClientView, HotelView } from "@ampm/core";

import { setToday } from "../../test/clock";
import { act, fireEvent, screen, within } from "../../test/render";
import { ENQUIRY } from "../consultancy/consultancy.fixtures";
import { UDAIPUR, hotelFixture } from "../hotels/hotels.test-utils";
import {
  ME_LOCKED,
  ME_SUBSCRIBER,
  TERM,
  jsonResponse,
  portalApi,
  renderPortal,
  type Handler,
} from "./portal.fixtures";
import type * as RouterStub from "./portal.test-router";

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest
    .requireActual<typeof RouterStub>("./portal.test-router")
    .expoRouterStub({ push: (href) => mockPush(href), replace: jest.fn(), back: jest.fn() }),
);

// The window's width decides whether the home stands in columns.
const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

beforeEach(() => {
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 1440;
  mockPush.mockClear();
});

const id = (suffix: string) => `018f0000-0000-7000-8000-0000000000${suffix}`;
const HOTELS: HotelView[] = [
  hotelFixture({ id: id("11"), name: "Raj Niwas Palace" }),
  hotelFixture({ id: id("12"), name: "Bagh Mahal Retreat" }),
  hotelFixture({ id: id("13"), name: "Aravalli Lake Resort" }),
];
const PLACES: DestinationBrowseItem[] = [{ ...UDAIPUR, hotelCount: 38 }];

const list = (items: readonly unknown[]): Handler => {
  return () => jsonResponse({ data: { items, nextCursor: null } });
};

/** The home's data: the hotels kept, the client's enquiries to them, the places and the search. */
function homeApi(saved: readonly HotelView[], enquiries: readonly HotelEnquiryClientView[]) {
  return portalApi(ME_SUBSCRIBER, {
    "GET /hotels/saved": list(
      saved.map((hotel) => ({
        id: hotel.id,
        note: null,
        savedAt: "2026-11-02T06:30:00.000Z",
        hotel,
      })),
    ),
    "GET /consultancy/enquiries": list(enquiries),
    "GET /hotels/destinations": () => jsonResponse({ data: { items: PLACES } }),
    "GET /hotels": list(HOTELS),
    "GET /crm/portal/plan": () =>
      jsonResponse({ data: { current: TERM, next: null, renewable: false } }),
  });
}

const asked = (
  hotelId: string,
  patch: Partial<HotelEnquiryClientView>,
): HotelEnquiryClientView => ({
  ...ENQUIRY,
  id: hotelId.replace(/..$/, "e1"),
  hotelId,
  ...patch,
});

const PROPOSAL_WAITS = asked(id("11"), {
  status: "client_decision",
  proposalAnswer: null,
  answerBy: "2027-01-05",
});

/** The order the home's parts are drawn in, of the ones named. */
const drawnOrder = (parts: RegExp): string[] =>
  screen.getAllByTestId(parts).map((part) => String(part.props.testID));

describe("The client's home (AHomeSub, AStart)", () => {
  it("fills the search in from the wedding, and counts what it would find", async () => {
    await renderPortal(homeApi([], []));
    expect(await screen.findByRole("button", { name: "Where: Udaipur" })).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Nights: 12 to 14 February 2027" })).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("link", { name: "Show 3 hotels" }));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/hotels",
      params: { destinationId: UDAIPUR.id },
    });
  });

  it("welcomes a client who has kept nothing with the places and how a hotel is found", async () => {
    await renderPortal(homeApi([], []));
    expect(await screen.findByRole("header", { name: "Welcome, Ananya" })).toBeOnTheScreen();
    expect(screen.getByText(/^Your plan is open until 10 January\./)).toBeOnTheScreen();
    expect(await screen.findByText("Pick a place")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("link", { name: /^Udaipur, 38 hotels/ }));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/hotels/destinations/[id]",
      params: { id: UDAIPUR.id, name: "Udaipur" },
    });
  });

  it("lists what the hotels said, and the hotels kept to compare them", async () => {
    const waiting = asked(id("12"), {
      status: "awaiting_hotel",
      submittedAt: "2026-11-04T06:30:00.000Z",
    });
    await renderPortal(homeApi(HOTELS, [waiting, PROPOSAL_WAITS]));
    expect(await screen.findByRole("header", { name: /, Ananya$/ })).toBeOnTheScreen();
    const enquiries = within(screen.getByTestId("home-enquiries"));
    expect(
      enquiries.getByText("The hotel is checking your dates. We asked on 4 November."),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("your-hotels")).getByText("Aravalli Lake Resort"),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Compare these hotels" }));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/hotels/compare",
      params: { ids: HOTELS.map((hotel) => hotel.id).join(",") },
    });
  });

  it("puts the proposal that waits for an answer first, in gold with its day", async () => {
    const later = asked(id("12"), {
      id: id("e2"),
      status: "client_decision",
      proposalAnswer: null,
      answerBy: "2027-01-20",
    });
    await renderPortal(homeApi(HOTELS, [later, PROPOSAL_WAITS]));
    expect(await screen.findByText("By 5 January")).toBeOnTheScreen();
    expect(drawnOrder(/^home-enquiry-/)).toEqual([
      `home-enquiry-${PROPOSAL_WAITS.id}`,
      `home-enquiry-${later.id}`,
    ]);
    await fireEvent.press(
      screen.getByRole("link", { name: /Your proposal is ready\. By 5 January$/ }),
    );
    expect(mockPush).toHaveBeenLastCalledWith(`/portal/requests/${PROPOSAL_WAITS.id}`);
    // While one waits, the ivory card asks for nothing else about the hotels.
    expect(screen.queryByTestId("next-step")).toBeNull();
  });

  it("asks for no answer once an offer's last day is over (D-282)", async () => {
    await renderPortal(homeApi(HOTELS, [{ ...PROPOSAL_WAITS, answerBy: "2026-12-20" }]));
    expect(await screen.findByTestId(`home-enquiry-${PROPOSAL_WAITS.id}`)).toBeOnTheScreen();
    expect(screen.queryByText("Your proposal is ready")).toBeNull();
    expect(screen.queryByText(/^By /)).toBeNull();
  });

  it("names the hotel of an enquiry the client never saved", async () => {
    await renderPortal(homeApi([], [{ ...PROPOSAL_WAITS, hotelName: "The Lake Pavilion" }]));
    expect(await screen.findByText("The Lake Pavilion")).toBeOnTheScreen();
    expect(screen.queryByTestId("your-hotels")).toBeNull();
  });

  it("asks about the hotels nobody has asked yet, on the ivory card", async () => {
    await renderPortal(homeApi(HOTELS, []));
    const step = within(await screen.findByTestId("next-step"));
    expect(step.getByText("Ask if they have your dates")).toBeOnTheScreen();
  });

  it("gives the plan its own line, with the way to its page", async () => {
    await renderPortal(homeApi(HOTELS, []));
    expect(await screen.findByText("Your plan ends on 10 January")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("manage-plan-link"));
    expect(mockPush).toHaveBeenLastCalledWith("/portal/plan");
  });

  it("has one order on a phone: the search, the enquiries, the hotels kept, then the card", async () => {
    mockWindow.width = 390;
    await renderPortal(homeApi(HOTELS, [asked(id("12"), { status: "awaiting_hotel" })]));
    await screen.findByTestId("next-step");
    expect(drawnOrder(/^(next-step|venue-search|home-enquiries|your-hotels|plan-panel)$/)).toEqual([
      "venue-search",
      "home-enquiries",
      "your-hotels",
      "next-step",
      "plan-panel",
    ]);
  });

  it("draws the home once it knows what waits, so nothing moves under a thumb", async () => {
    mockWindow.width = 390;
    const waits = homeApi(HOTELS, [PROPOSAL_WAITS]);
    let answer: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (answer = resolve));
    await renderPortal(async (input, init) => {
      if (String(input).includes("/consultancy/enquiries")) await held;
      return waits(input, init);
    });
    expect(await screen.findByTestId("home-loading")).toBeOnTheScreen();
    expect(screen.queryByTestId("venue-search")).toBeNull();
    await act(async () => answer());
    expect(await screen.findByText("By 5 January")).toBeOnTheScreen();
  });
});

describe("Paying at a desk (APlans)", () => {
  const PAY = { name: "Pay ₹50,000" } as const;

  it("sets the payment on ivory beside what the plan opens and the wedding", async () => {
    await renderPortal(portalApi(ME_LOCKED));
    expect(await screen.findByText("See every hotel, with its rates")).toBeOnTheScreen();
    expect(await screen.findByText("What you get")).toBeOnTheScreen();
    const plan = within(await screen.findByTestId("plan-discovery"));
    expect(plan.getByText("₹50,000")).toBeOnTheScreen();
    expect(await plan.findByRole("button", PAY)).toBeOnTheScreen();
    expect(String(screen.getByTestId("activation-columns").props.className)).toContain("flex-row");
  });

  it("keeps a client's enquiries in reach before they pay", async () => {
    const assisted = {
      ...ME_LOCKED,
      entitlements: { ...ME_LOCKED.entitlements, modules: ["hotel_assistance" as const] },
    };
    await renderPortal(portalApi(assisted));
    expect(await screen.findByTestId("enquiries-link")).toBeOnTheScreen();
  });
});
