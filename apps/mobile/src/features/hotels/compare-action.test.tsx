import type { HotelEnquiryClientView } from "@ampm/core";

import { fireEvent, renderWithProviders, screen } from "../../test/render";
import { ENQUIRY } from "../consultancy/consultancy.fixtures";
import { CompareAction } from "./compare-action";
import { hotelFixture } from "./hotels.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

const HOTEL = hotelFixture();

const show = (enquiry: HotelEnquiryClientView | undefined, short = false) =>
  renderWithProviders(<CompareAction item={HOTEL} enquiry={enquiry} short={short} />);
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

beforeEach(() => mockPush.mockClear());

describe("CompareAction", () => {
  it("asks AMPM to check a hotel nobody has asked yet, in fewer words on a phone", async () => {
    await show(undefined);
    await press("Ask AMPM to check, The Lake Pavilion");
    expect(mockPush).toHaveBeenCalledWith(`/portal/requests/new?hotelId=${HOTEL.id}`);
    await screen.unmount();
    await show(undefined, true);
    expect(
      screen.getByRole("button", { name: "Check dates, The Lake Pavilion" }),
    ).toBeOnTheScreen();
  });

  it("asks afresh once the last enquiry is closed", async () => {
    await show({ ...ENQUIRY, status: "closed", outcome: "withdrawn" });
    await press("Ask AMPM to check, The Lake Pavilion");
    expect(mockPush).toHaveBeenCalledWith(`/portal/requests/new?hotelId=${HOTEL.id}`);
  });

  it("opens the proposal that waits for the client", async () => {
    await show(ENQUIRY);
    await press("See the proposal, The Lake Pavilion");
    expect(mockPush).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY.id}`);
    await screen.unmount();
    await show(ENQUIRY, true);
    expect(
      screen.getByRole("button", { name: "See proposal, The Lake Pavilion" }),
    ).toBeOnTheScreen();
  });

  it.each([
    ["submitted", "Asked"],
    ["awaiting_hotel", "Asked"],
    ["response_received", "Available"],
    ["confirmed", "Booked"],
  ] as const)("follows an enquiry that is %s, saying '%s'", async (status, words) => {
    await show({ ...ENQUIRY, status });
    await press(`${words}, The Lake Pavilion`);
    expect(mockPush).toHaveBeenCalledWith(`/portal/requests/${ENQUIRY.id}`);
  });

  it("no longer asks for an answer the client has given", async () => {
    await show({ ...ENQUIRY, proposalAnswer: "accepted" });
    expect(screen.getByRole("button", { name: "Accepted, The Lake Pavilion" })).toBeOnTheScreen();
  });
});
