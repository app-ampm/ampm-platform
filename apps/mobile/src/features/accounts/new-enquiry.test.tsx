import { jsonResponse } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { hotelStaffViewFixture } from "../hotels-admin/hotels-admin.test-utils";
import {
  ACCOUNT_ID,
  accountContactViewFixture,
  ok,
  renderWithApi,
  routedFetch,
} from "./accounts.test-utils";
import { enquiryClientOptions } from "./new-enquiry";
import { NewEnquirySheet } from "./new-enquiry-sheet";

const HOTEL_ID = "018f0000-0000-7000-8000-00000000beef";
const BRIDE_ID = "018f0000-0000-7000-8000-0000000d0e01";
const GROOM_ID = "018f0000-0000-7000-8000-0000000d0e02";
const ENQUIRY_ID = "018f0000-0000-7000-8000-0000000d0e03";

const contacts = [
  accountContactViewFixture({ userId: BRIDE_ID }),
  accountContactViewFixture({ id: "c-2", name: "Anil Sharma", relation: "Father", userId: null }),
  accountContactViewFixture({
    id: "c-3",
    name: "Arjun Mehta",
    relation: "Groom",
    userId: GROOM_ID,
  }),
];

/** The sheet's API: the hotel search and the create, whose bodies `sent` collects. */
function sheetFetch(sent: unknown[], create: () => Response) {
  const hotels = { items: [hotelStaffViewFixture({ id: HOTEL_ID })], nextCursor: null };
  return routedFetch({
    "/hotels-admin/hotels": () => ok(hotels),
    "/consultancy-admin/enquiries": (init) => {
      sent.push(JSON.parse(String(init?.body)));
      return create();
    },
  });
}

async function fillAndSend(): Promise<void> {
  await fireEvent.press(await screen.findByTestId(`raise-enquiry-hotel-${HOTEL_ID}`));
  await fireEvent.changeText(screen.getByPlaceholderText("2027-02-14"), "2027-11-20");
  await fireEvent.changeText(screen.getByPlaceholderText("2027-02-16"), "2027-11-22");
  await fireEvent.changeText(screen.getByPlaceholderText("120"), "250");
  await fireEvent.press(screen.getByText("Send enquiry"));
}

describe("New enquiry on the client hub (D-229)", () => {
  it("lists only the contacts who sign in, named with their relation", () => {
    expect(enquiryClientOptions(contacts)).toEqual([
      { value: BRIDE_ID, label: "Priya Sharma (Bride)" },
      { value: GROOM_ID, label: "Arjun Mehta (Groom)" },
    ]);
  });

  it("sends CP-07's request for the account's first client, then closes", async () => {
    const sent: unknown[] = [];
    const onClose = jest.fn();
    const created = () => ok({ enquiryId: ENQUIRY_ID, existing: false });
    await renderWithApi(
      <NewEnquirySheet open onClose={onClose} accountId={ACCOUNT_ID} contacts={contacts} />,
      sheetFetch(sent, created),
    );
    expect(screen.getByText("Send enquiry")).toBeDisabled();
    await fillAndSend();
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sent).toEqual([
      expect.objectContaining({
        accountId: ACCOUNT_ID,
        requesterId: BRIDE_ID,
        hotelId: HOTEL_ID,
        dateFrom: "2027-11-20",
        dateTo: "2027-11-22",
        guestEstimate: 250,
      }),
    ]);
  });

  it("shows the API's reason and keeps the sheet open", async () => {
    const onClose = jest.fn();
    const refused = () =>
      jsonResponse(
        {
          error: {
            code: "validation_failed",
            message: "Validation failed",
            details: [
              { path: "requesterId", message: "This client cannot request hotel assistance" },
            ],
          },
        },
        400,
      );
    await renderWithApi(
      <NewEnquirySheet open onClose={onClose} accountId={ACCOUNT_ID} contacts={contacts} />,
      sheetFetch([], refused),
    );
    await fillAndSend();
    expect(
      await screen.findByText("This client cannot request hotel assistance"),
    ).toBeOnTheScreen();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says why there is no form when no one on the account signs in", async () => {
    const noLogins = [accountContactViewFixture({ userId: null })];
    await renderWithApi(
      <NewEnquirySheet open onClose={jest.fn()} accountId={ACCOUNT_ID} contacts={noLogins} />,
      sheetFetch([], () => ok({})),
    );
    expect(
      await screen.findByText("No one on this account signs in to the portal yet"),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Send enquiry")).toBeNull();
  });
});
