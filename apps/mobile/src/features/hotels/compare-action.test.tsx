import type { HotelEnquiryClientView } from "@ampm/core";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { ENQUIRY } from "../consultancy/consultancy.fixtures";
import type * as PortalTestRouter from "../portal/portal.test-router";
import { savedStatus } from "../portal/saved-status.format";
import { CompareAction } from "./compare-action";
import { hotelFixture } from "./hotels.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest
    .requireActual<typeof PortalTestRouter>("../portal/portal.test-router")
    .expoRouterStub({ push: (href) => mockPush(href) }),
);

const HOTEL = hotelFixture();

const show = (enquiry: HotelEnquiryClientView | undefined, isShort = false) =>
  renderWithProviders(<CompareAction item={HOTEL} enquiry={enquiry} isShort={isShort} />);
const press = (name: string) => fireEvent.press(screen.getByRole("link", { name }));
const ASK = "Ask about these dates, The Lake Pavilion";

beforeEach(() => mockPush.mockClear());

describe("CompareAction", () => {
  it("asks about the dates at a hotel nobody has asked yet, in fewer words where it is narrow", async () => {
    await show(undefined);
    expect(screen.getByText("Ask about these dates")).toBeOnTheScreen();
    await press(ASK);
    expect(mockPush).toHaveBeenCalledWith(`/portal/requests/new?hotelId=${HOTEL.id}`);
    await screen.unmount();
    await show(undefined, true);
    expect(screen.getByText("Ask")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: ASK })).toBeOnTheScreen();
  });

  it("asks afresh once the last enquiry is closed", async () => {
    await show({ ...ENQUIRY, status: "closed", outcome: "withdrawn" });
    await press(ASK);
    expect(mockPush).toHaveBeenCalledWith(`/portal/requests/new?hotelId=${HOTEL.id}`);
  });

  it("opens the proposal that waits for the client", async () => {
    await show(ENQUIRY);
    await press("See the proposal, The Lake Pavilion");
    expect(mockPush).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY.id}`);
  });

  it.each(["submitted", "awaiting_hotel", "response_received", "confirmed"] as const)(
    "says where an enquiry that is %s stands, and opens it",
    async (status) => {
      const enquiry = { ...ENQUIRY, status };
      await show(enquiry);
      expect(screen.getByText(savedStatus(enquiry, new Date()).line)).toBeOnTheScreen();
      await press("See your enquiry, The Lake Pavilion");
      expect(mockPush).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY.id}`);
    },
  );

  it("no longer asks for an answer the client has given", async () => {
    await show({ ...ENQUIRY, proposalAnswer: "accepted" });
    expect(
      screen.getByRole("link", { name: "See your enquiry, The Lake Pavilion" }),
    ).toBeOnTheScreen();
  });
});
