import type { HotelEnquiryClientView, MeResponse } from "@ampm/core";

import { fireEvent, screen, within } from "../../test/render";
import { CLOSED_ENQUIRY, ENQUIRY } from "../consultancy/consultancy.fixtures";
import { HotelDetailScreen } from "./hotel-detail-screen";
import { ratesOf } from "./hotel-page.fixtures";
import {
  clientMe,
  DEMO,
  detailFixture,
  fail,
  fakeApi,
  HOTEL_ID,
  ok,
  pageOf,
  renderWithApi,
} from "./hotels.test-utils";

/* The hotel's page for someone who has asked about it already, for a demo, and once a plan has ended. */

const mockPush = jest.fn();
const mockDismissTo = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    replace: jest.fn(),
    push: mockPush,
    dismissTo: mockDismissTo,
  }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const ASKER = clientMe(["hotel_discovery", "saved_hotels", "hotel_assistance"]);
const DEMO_ME: MeResponse = { ...ASKER, principal: DEMO, isDemo: true };
const asked = (enquiry: HotelEnquiryClientView): HotelEnquiryClientView => ({
  ...enquiry,
  hotelId: HOTEL_ID,
});

async function show(me: MeResponse, enquiries: readonly HotelEnquiryClientView[] = []) {
  const api = fakeApi((_, url) => {
    if (url.pathname === "/me") return ok(me);
    if (url.pathname === "/consultancy/enquiries") return ok(pageOf(enquiries));
    return url.pathname === `/hotels/${HOTEL_ID}`
      ? ok(detailFixture({ rates: ratesOf("verified") }))
      : undefined;
  });
  await renderWithApi(<HotelDetailScreen hotelId={HOTEL_ID} />, api.fetch);
  await screen.findByRole("header", { name: "The Lake Pavilion" });
}

beforeEach(() => {
  mockPush.mockClear();
  mockWindow.width = 1440;
});

describe("a hotel they have asked about", () => {
  it.each([
    ["a desk", 1440, 2],
    ["a phone", 390, 1],
  ])("opens the enquiry instead of asking again, on %s", async (_, width, count) => {
    mockWindow.width = width;
    await show(ASKER, [asked(ENQUIRY)]);
    const ways = await screen.findAllByRole("link", { name: "Open your enquiry" });
    expect(ways).toHaveLength(count);
    expect(screen.queryByRole("link", { name: /^Ask (about|us)/ })).toBeNull();
    await fireEvent.press(ways[0] as (typeof ways)[number]);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/requests/[id]",
      params: { id: ENQUIRY.id },
    });
  });

  it("says at the page's end what came of it", async () => {
    await show(ASKER, [asked(ENQUIRY)]);
    await screen.findAllByRole("link", { name: "Open your enquiry" });
    const closing = within(screen.getByTestId("hotel-closing"));
    expect(closing.queryByText("Is it free on your dates?")).toBeNull();
    expect(closing.getByRole("header")).toHaveTextContent(/dates|hotel/);
  });

  it("may be asked again once that enquiry is closed", async () => {
    await show(ASKER, [asked(CLOSED_ENQUIRY)]);
    expect(await screen.findByText("Your enquiry is closed")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "Ask us to check" })).toBeOnTheScreen();
  });
});

describe("a hotel in a demo", () => {
  it("offers a talk with AMPM, as the demo asks no hotel", async () => {
    await show(DEMO_ME);
    expect(await screen.findAllByRole("link", { name: "Talk to AMPM about it" })).toHaveLength(2);
    expect(screen.queryByRole("link", { name: /^Ask (about|us)/ })).toBeNull();
    expect(
      screen.getByText("The demo asks no hotel. With a plan, we ask about your dates for you."),
    ).toBeOnTheScreen();
  });
});

describe("a hotel once the plan has ended", () => {
  const closed = (me: MeResponse) =>
    fakeApi((_, url) => (url.pathname === "/me" ? ok(me) : fail("not_found", 404)));

  it("says that the plan closed it, with the way to the plans", async () => {
    await renderWithApi(<HotelDetailScreen hotelId={HOTEL_ID} />, closed(clientMe([])).fetch);
    expect(await screen.findByText("Your plan doesn’t open this hotel now")).toBeOnTheScreen();
    expect(screen.queryByText("Hotel not found")).toBeNull();
    await fireEvent.press(screen.getByRole("link", { name: "See plans" }));
    expect(mockDismissTo).toHaveBeenCalledWith("/portal");
  });

  it("still says that there is none to a client with a plan", async () => {
    await renderWithApi(<HotelDetailScreen hotelId={HOTEL_ID} />, closed(ASKER).fetch);
    expect(await screen.findByText("Hotel not found")).toBeOnTheScreen();
  });
});
