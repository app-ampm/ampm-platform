import { Linking } from "react-native";

import { fireEvent, screen, waitFor } from "../../test/render";
import { hotelStaffDetailViewFixture } from "../hotels-admin/hotels-admin.test-utils";
import {
  detailFixture,
  ENQUIRY_ID,
  failure,
  HOTEL_ID,
  renderWithApi,
  routedFetch,
  ok,
  STAFF_USER_ID,
  workspaceRoutes,
  type Route,
  type SentRequest,
} from "./consultancy-admin.test-utils";
import { EnquiryHeading } from "./enquiry-heading";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

const HOTEL = `GET /hotels-admin/hotels/${HOTEL_ID}`;

async function renderHeading(enquiry = detailFixture(), routes: Record<string, Route> = {}) {
  const sent: SentRequest[] = [];
  await renderWithApi(
    <EnquiryHeading enquiry={enquiry} back={{ label: "Hotel requests", onPress: jest.fn() }} />,
    routedFetch({ ...workspaceRoutes(), ...routes }, sent),
  );
  return sent;
}

describe("EnquiryHeading: who holds it", () => {
  it("says nobody is on it yet while nobody holds the enquiry", async () => {
    await renderHeading();
    const holder = screen.getByTestId("enquiry-heading-holder");
    expect(holder).toHaveTextContent("Nobody on it yet");
    expect(holder).toHaveProp("accessibilityLabel", "Unassigned");
  });

  it("names the holder, short on the page and in full for a screen reader", async () => {
    await renderHeading(
      detailFixture({ assignedUserId: STAFF_USER_ID, assignedUserName: "Meera Iyer" }),
    );
    const holder = screen.getByTestId("enquiry-heading-holder");
    expect(holder).toHaveTextContent("With Meera I.");
    expect(holder).toHaveProp("accessibilityLabel", "Held by Meera Iyer");
  });
});

describe("EnquiryHeading: the client's own view", () => {
  it("opens the request as the client sees it", async () => {
    await renderHeading();
    await fireEvent.press(await screen.findByRole("link", { name: /^See it as / }));
    expect(mockPush).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}/preview`);
  });
});

describe("EnquiryHeading: calling the hotel", () => {
  const contact = (name: string, phone: string | null, isPrimary: boolean) => ({
    id: `018f0000-0000-7000-8000-0000000000${isPrimary ? "11" : "12"}`,
    hotelId: HOTEL_ID,
    name,
    roleTitle: null,
    phone,
    email: null,
    isPrimary,
  });

  it("rings the hotel's main contact", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    const hotel = hotelStaffDetailViewFixture({
      id: HOTEL_ID,
      contacts: [
        contact("Night desk", "+91 90000 00002", false),
        contact("Rhea Nair", "+91 90000 00001", true),
      ],
    });
    await renderHeading(detailFixture(), { [HOTEL]: () => ok(hotel) });
    await fireEvent.press(await screen.findByRole("button", { name: "Call the hotel: Rhea Nair" }));
    expect(open).toHaveBeenCalledWith("tel:+919000000001");
    open.mockRestore();
  });

  it("offers no call where the hotel's contacts are not the reader's to see", async () => {
    const sent = await renderHeading(detailFixture(), { [HOTEL]: () => failure("forbidden", 403) });
    await waitFor(() =>
      expect(sent.some(({ path }) => path === `/hotels-admin/hotels/${HOTEL_ID}`)).toBe(true),
    );
    expect(await screen.findByRole("link", { name: /^See it as / })).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-call-hotel")).toBeNull();
  });
});
