import type {
  DestinationBrowseItem,
  HotelEnquiryClientView,
  HotelProposalClientView,
  HotelView,
} from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import { ENQUIRY, SHARED_PROPOSAL } from "../consultancy/consultancy.fixtures";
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

const PROPOSAL_WAITS = asked(id("11"), { status: "client_decision", proposalAnswer: null });

describe("The client's home at a desk (Portal-Start)", () => {
  it("asks the question over the picture, with the search filled in from the wedding", async () => {
    await renderPortal(homeApi([], []));
    expect(await screen.findByText("Where will it happen, Ananya?")).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: "Place: Udaipur" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Dates: 12–14 Feb 2027" })).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("button", { name: "Show 3 hotels" }));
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
    await fireEvent.press(card.getByRole("button", { name: "Compare them" }));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/hotels/compare",
      params: { ids: HOTELS.map((hotel) => hotel.id).join(",") },
    });
  });

  it("puts the proposal that waits for an answer on the gold card", async () => {
    await renderPortal(homeApi(HOTELS, [PROPOSAL_WAITS]));
    const step = within(await screen.findByTestId("next-step"));
    expect(await step.findByText("Read the Raj Niwas Palace proposal")).toBeOnTheScreen();
    await fireEvent.press(step.getByRole("button", { name: "Read it" }));
    expect(mockPush).toHaveBeenLastCalledWith(`/portal/requests/${PROPOSAL_WAITS.id}`);
  });

  it.each([
    ["2026-12-21", /They’ll hold it until 21 Dec 2026\./],
    ["2026-12-20", "The hotel held its price until 20 Dec. We can ask for a new one."],
  ])("says how a proposal good until %s stands (D-282)", async (validUntil, line) => {
    await renderPortal(homeApi(HOTELS, [PROPOSAL_WAITS], [{ ...SHARED_PROPOSAL, validUntil }]));
    const step = within(await screen.findByTestId("next-step"));
    expect(await step.findByText(line)).toBeOnTheScreen();
  });

  it("starts from a place, with the plan's days beside the heading", async () => {
    await renderPortal(homeApi([], []));
    await fireEvent.press(await screen.findByRole("button", { name: "Udaipur, 38 hotels" }));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/hotels/destinations/[id]",
      params: { id: UDAIPUR.id, name: "Udaipur" },
    });
    expect(screen.getByTestId("manage-plan-link")).toBeOnTheScreen();
  });

  it("keeps the phone's order: the search card, the plan's days, then the arches", async () => {
    mockWindow.width = 390;
    await renderPortal(homeApi(HOTELS, []));
    expect(await screen.findByText("Where will it happen?")).toBeOnTheScreen();
    expect(await screen.findByText("Your three")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Raj Niwas Palace, Saved" })).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Compare these hotels" })).toBeOnTheScreen();
    // A phone's gold card is kept for a proposal that waits.
    expect(screen.queryByTestId("next-step")).toBeNull();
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
