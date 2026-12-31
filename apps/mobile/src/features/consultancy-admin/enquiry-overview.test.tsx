import { renderAsStaff } from "../../test/as-staff";
import { fireEvent, screen, within } from "../../test/render";
import {
  ENQUIRY_ID,
  detailFixture,
  ok,
  page,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./consultancy-admin.test-utils";
import { StaffEnquiryDetailScreen } from "./enquiry-detail-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

type Detail = ReturnType<typeof detailFixture>;

/** The enquiry, with nothing on its booking tab. */
function enquiryFetch(detail: Detail): FetchFn {
  return routedFetch({
    [`GET /consultancy-admin/enquiries/${ENQUIRY_ID}`]: () => ok(detail),
    "GET /consultancy-admin/proposals": () => page([]),
    "GET /crm/service-agreements": () => page([]),
    "GET /consultancy-admin/site-visits": () => page([]),
    "GET /consultancy-admin/booking-milestones": () => page([]),
    "GET /consultancy/assistance-services": () => ok({ items: SERVICES }),
  });
}

const SERVICES = [
  { key: "availability_check", name: "Availability check", chargeable: false },
  { key: "site_visit", name: "Accompanied site visit", chargeable: true },
];

async function renderDetail(fetchImpl: FetchFn): Promise<void> {
  await renderWithApi(<StaffEnquiryDetailScreen enquiryId={ENQUIRY_ID} />, fetchImpl);
}

/** Where the enquiry stands, its next step, and what the client asked for. */
describe("StaffEnquiryDetailScreen: where it stands and what was asked", () => {
  it("puts the enquiry on the pipeline and says the next step", async () => {
    await renderDetail(enquiryFetch(detailFixture()));
    expect(await screen.findByLabelText("New, current step")).toBeOnTheScreen();
    expect(screen.getByLabelText("Confirmed, not started")).toBeOnTheScreen();
    const next = screen.getByTestId("enquiry-next-step");
    expect(within(next).getByText("A new enquiry")).toBeOnTheScreen();
    // The page opens on the request, which is where that step is, so nothing points elsewhere.
    expect(screen.getByRole("tab", { name: "The request" })).toBeSelected();
    expect(within(next).queryByRole("button", { name: "Go to booking" })).toBeNull();
    expect(within(next).queryByRole("link")).toBeNull();
  });

  it.each([
    ["SM", 1],
    ["HT", 0],
  ] as const)("says to %s whose next step it is, when it is not theirs", async (role, said) => {
    const enquiry = <StaffEnquiryDetailScreen enquiryId={ENQUIRY_ID} />;
    await renderAsStaff(role, enquiry, enquiryFetch(detailFixture()));
    const next = within(await screen.findByTestId("enquiry-next-step"));
    expect(next.getByText("A new enquiry")).toBeOnTheScreen();
    expect(next.queryAllByText("Next, for the hotel team")).toHaveLength(said);
  });

  it("links the next step to the tab its work is on", async () => {
    const detail = detailFixture({
      status: "client_decision",
      latestProposal: {
        id: "018f0000-0000-7000-8000-0000000008d1",
        versionNumber: 3,
        status: "accepted",
      },
    });
    await renderDetail(enquiryFetch(detail));
    expect(await screen.findByText("The client accepted version 3")).toBeOnTheScreen();
    expect(screen.getByLabelText("Client decision, current step")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Go to booking" }));
    expect(screen.getByRole("tab", { name: "Booking" })).toBeSelected();
  });

  it("names who sent it, with what they asked for laid out and their words in what was said", async () => {
    const detail = detailFixture({
      roomsRequired: 60,
      datesFlexible: true,
      requestedServices: ["availability_check", "site_visit"],
      contactPreference: "WhatsApp after 6pm",
      notesClient: "Is the lake lawn free on the 13th?",
    });
    await renderDetail(enquiryFetch(detail));
    const client = await screen.findByTestId("enquiry-client-card");
    expect(within(client).getByText("Ananya Sharma")).toBeOnTheScreen();
    expect(within(client).getByLabelText("Prefers: WhatsApp after 6pm")).toBeOnTheScreen();
    const asked = screen.getByTestId("enquiry-request-card");
    expect(
      within(asked).getByLabelText(/^Dates: 12 to 14 February 2027, They can move$/),
    ).toBeOnTheScreen();
    expect(within(asked).getByLabelText("Guests: 300 guests")).toBeOnTheScreen();
    expect(within(asked).getByLabelText("Rooms: 60 rooms")).toBeOnTheScreen();
    expect(
      within(asked).getByLabelText("Planning: Sangeet, wedding and reception"),
    ).toBeOnTheScreen();
    // The services the client ticked (D-250), by the client's names for them.
    expect(
      await within(asked).findByLabelText("Help with: Availability check, Accompanied site visit"),
    ).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("enquiry-client-note")).getByText(
        /Is the lake lawn free on the 13th\?/,
      ),
    ).toBeOnTheScreen();
  });
});
