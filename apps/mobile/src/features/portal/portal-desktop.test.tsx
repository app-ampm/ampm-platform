import type {
  DestinationBrowseItem,
  HotelEnquiryClientView,
  HotelProposalClientView,
  HotelView,
} from "@ampm/core";

import { setToday } from "../../test/clock";
import { act, fireEvent, screen, within } from "../../test/render";
import { ENQUIRY, HOTEL, SHARED_PROPOSAL } from "../consultancy/consultancy.fixtures";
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

// The window's width decides between the phone's home and the portal's.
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
function homeApi(
  saved: readonly HotelView[],
  enquiries: readonly HotelEnquiryClientView[],
  offers: readonly HotelProposalClientView[] = [],
) {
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
    // The hotel itself, for a proposal from one the client never saved.
    [`GET /hotels/${id("11")}`]: () =>
      jsonResponse({ data: { ...HOTEL, id: id("11"), name: "The Lake Pavilion" } }),
    [`GET /consultancy/enquiries/${PROPOSAL_WAITS.id}/proposals`]: list(offers),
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

describe("The client's home at a desk (Portal-Start)", () => {
  it("asks the question over the picture, with the search filled in from the wedding", async () => {
    await renderPortal(homeApi([], []));
    expect(await screen.findByText("Where will it happen, Ananya?")).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: "Place: Udaipur" })).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Dates: 12–14 Feb 2027" })).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("link", { name: "Show 3 hotels" }));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/hotels",
      params: { destinationId: UDAIPUR.id },
    });
  });

  it("lists the hotels kept with what each said, and compares them", async () => {
    const waiting = asked(id("12"), {
      status: "awaiting_hotel",
      submittedAt: "2026-11-04T06:30:00.000Z",
    });
    await renderPortal(homeApi(HOTELS, [PROPOSAL_WAITS, waiting]));
    const card = within(await screen.findByTestId("your-hotels"));
    expect(card.getByText("Your three")).toBeOnTheScreen();
    expect(await card.findByText("Proposal")).toBeOnTheScreen();
    expect(card.getByText("We asked on 4 Nov.")).toBeOnTheScreen();
    expect(card.getByText("Saved. We haven’t asked yet.")).toBeOnTheScreen();
    await fireEvent.press(card.getByRole("link", { name: "Compare them" }));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/hotels/compare",
      params: { ids: HOTELS.map((hotel) => hotel.id).join(",") },
    });
  });

  it("puts the proposal that waits for an answer on the gold card", async () => {
    await renderPortal(homeApi(HOTELS, [PROPOSAL_WAITS]));
    const step = within(await screen.findByTestId("next-step"));
    expect(await step.findByText("Read the Raj Niwas Palace proposal")).toBeOnTheScreen();
    expect(step.getByText("Needs your answer by 5 Jan")).toBeOnTheScreen();
    await fireEvent.press(step.getByRole("link", { name: "Read it" }));
    expect(mockPush).toHaveBeenLastCalledWith(`/portal/requests/${PROPOSAL_WAITS.id}`);
    // The board stands it beside their hotels.
    expect(drawnOrder(/^(next-step|your-hotels)$/)).toEqual(["your-hotels", "next-step"]);
  });

  it("names the hotel of a proposal the client never saved, without saying “the” twice", async () => {
    await renderPortal(homeApi([], [PROPOSAL_WAITS]));
    const step = within(await screen.findByTestId("next-step"));
    expect(await step.findByText("Read the Lake Pavilion proposal")).toBeOnTheScreen();
  });

  it.each([
    [
      "2026-12-21",
      "Needs your answer by 21 Dec",
      "₹70,50,000 for your dates. They’ll hold it until then.",
    ],
    ["2026-12-20", "Next step", "The hotel held its price until 20 Dec. We can ask for a new one."],
  ])("says how a proposal good until %s stands (D-282)", async (validUntil, label, line) => {
    const waits = { ...PROPOSAL_WAITS, answerBy: validUntil };
    await renderPortal(homeApi(HOTELS, [waits], [{ ...SHARED_PROPOSAL, validUntil }]));
    const step = within(await screen.findByTestId("next-step"));
    expect(await step.findByText(line)).toBeOnTheScreen();
    expect(step.getByText(label)).toBeOnTheScreen();
  });

  it("asks for the soonest answer, and says another proposal waits too", async () => {
    const later = asked(id("12"), {
      id: id("e2"),
      status: "client_decision",
      proposalAnswer: null,
      answerBy: "2027-01-20",
    });
    await renderPortal(homeApi(HOTELS, [later, PROPOSAL_WAITS]));
    const step = within(await screen.findByTestId("next-step"));
    expect(await step.findByText("Read the Raj Niwas Palace proposal")).toBeOnTheScreen();
    expect(step.getByText(/One more proposal waits in your enquiries\./)).toBeOnTheScreen();
  });

  it("never asks about hotels it has not checked for an enquiry yet", async () => {
    const waits = homeApi(HOTELS, []);
    await renderPortal((input, init) =>
      String(input).includes("/consultancy/enquiries") ? new Promise(() => {}) : waits(input, init),
    );
    expect(await screen.findByTestId("your-hotels-loading")).toBeOnTheScreen();
    expect(screen.queryByTestId("next-step")).toBeNull();
    expect(screen.queryByText("Saved. We haven’t asked yet.")).toBeNull();
  });

  it("puts it above their hotels on a tablet held upright, where the two are stacked", async () => {
    mockWindow.width = 768;
    await renderPortal(homeApi(HOTELS, [PROPOSAL_WAITS]));
    await screen.findByTestId("next-step");
    expect(drawnOrder(/^(next-step|your-hotels)$/)).toEqual(["next-step", "your-hotels"]);
  });

  it("starts from a place, with the plan's days beside the heading", async () => {
    await renderPortal(homeApi([], []));
    await fireEvent.press(await screen.findByRole("link", { name: "Udaipur, 38 hotels" }));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/hotels/destinations/[id]",
      params: { id: UDAIPUR.id, name: "Udaipur" },
    });
    expect(screen.getByTestId("manage-plan-link")).toHaveProp(
      "className",
      expect.stringContaining("web:hover:opacity-80"),
    );
  });

  it("keeps the phone's order: the search card, the plan's days, then the arches", async () => {
    mockWindow.width = 390;
    await renderPortal(homeApi(HOTELS, []));
    expect(await screen.findByText("Where will it happen?")).toBeOnTheScreen();
    expect(await screen.findByText("Your three")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Raj Niwas Palace, Saved" })).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Compare these hotels" })).toBeOnTheScreen();
    // A phone's gold card is kept for a proposal that waits.
    expect(screen.queryByTestId("next-step")).toBeNull();
  });

  it.each([
    [
      "puts it before everything on a phone while it can be answered",
      "2027-01-05",
      ["next-step", "venue-search", "your-hotels"],
    ],
    [
      "leaves it below once its day is over (D-282)",
      "2026-12-20",
      ["venue-search", "your-hotels", "next-step"],
    ],
  ])("%s", async (_what, answerBy, order) => {
    mockWindow.width = 390;
    await renderPortal(homeApi(HOTELS, [{ ...PROPOSAL_WAITS, answerBy }]));
    await screen.findByTestId("next-step");
    expect(drawnOrder(/^(next-step|venue-search|your-hotels)$/)).toEqual(order);
  });

  it("draws a phone's home once it knows what waits, so nothing moves under a thumb", async () => {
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
    expect(await screen.findByTestId("next-step")).toBeOnTheScreen();
  });
});

describe("Paying at a desk (Portal-Activate)", () => {
  const PAY = { name: "Pay ₹50,000" } as const;

  it("sets the wedding and the payment on paper beside what the plan opens", async () => {
    await renderPortal(portalApi(ME_LOCKED));
    expect(await screen.findByText("Open every hotel for a month")).toBeOnTheScreen();
    expect(
      await screen.findByText("Ananya and Rohan, check your details, then pay once."),
    ).toBeOnTheScreen();
    expect(await screen.findByText("1. Is this right?")).toBeOnTheScreen();
    expect(
      within(await screen.findByTestId("plan-pay")).getByRole("button", PAY),
    ).toBeOnTheScreen();
    expect(String(screen.getByTestId("activation-columns").props.className)).toContain("flex-row");
    expect(within(screen.getByTestId("plan-discovery")).getByText("₹50,000")).toBeOnTheScreen();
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
