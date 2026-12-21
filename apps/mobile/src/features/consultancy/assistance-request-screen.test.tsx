import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor } from "../../test/render";
import { renderWithApi } from "../../test/api";
import { conversation, CONVERSATION_ID } from "../chat/chat.fixtures";
import { AssistanceRequestScreen, type AssistanceRequestStart } from "./assistance-request-screen";
import {
  ENQUIRY,
  ENQUIRY_ID,
  fakeApi,
  HOTEL,
  HOTEL_ID,
  ok,
  page,
  type FakeCall,
  type FakeResponse,
} from "./consultancy.fixtures";

const mockRouter = { back: jest.fn(), replace: jest.fn(), push: jest.fn() };

jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

const SEND = "POST /consultancy/assistance-requests";
const DESTINATION_ID = HOTEL.destination.id;
const SERVICES = {
  items: [
    { key: "availability_check", name: "Check availability", chargeable: false },
    { key: "negotiation", name: "Negotiate rates", chargeable: true },
  ],
};

function wizardApi(overrides: Record<string, FakeResponse> = {}, calls: FakeCall[] = []) {
  return fakeApi(
    {
      [`GET /hotels/${HOTEL_ID}`]: ok(HOTEL),
      "GET /hotels/saved": ok(page([])),
      "GET /hotels/destinations": ok({ items: [{ ...HOTEL.destination, hotelCount: 3 }] }),
      "GET /consultancy/assistance-services": ok(SERVICES),
      [SEND]: ok({ kind: "enquiries", items: [{ enquiry: ENQUIRY, existing: false }] }),
      ...overrides,
    },
    calls,
  );
}

async function renderWizard(start: AssistanceRequestStart, fetchImpl: typeof fetch) {
  await renderWithApi(<AssistanceRequestScreen start={start} />, fetchImpl);
}

const next = () => screen.getByTestId("request-next");

async function fillDetails(): Promise<void> {
  await fireEvent.changeText(screen.getByPlaceholderText("2027-02-14"), "2099-02-14");
  await fireEvent.changeText(screen.getByPlaceholderText("2027-02-16"), "2099-02-16");
  await fireEvent.changeText(screen.getByPlaceholderText("120"), "150");
}

async function dismissToast(): Promise<void> {
  await fireEvent.press(await screen.findByRole("button", { name: uiCopy.dismiss }));
}

beforeEach(() => jest.clearAllMocks());

describe("AssistanceRequestScreen", () => {
  it("walks the four steps and sends one request for the chosen hotel", async () => {
    const calls: FakeCall[] = [];
    await renderWizard({ target: { kind: "hotels", hotelIds: [HOTEL_ID] } }, wizardApi({}, calls));
    expect(await screen.findByText("The Lake Pavilion")).toBeOnTheScreen();
    await fireEvent.press(next());

    expect(next()).toBeDisabled();
    await fillDetails();
    await fireEvent.press(next());

    expect(await screen.findByText("Included in your plan")).toBeOnTheScreen();
    expect(screen.getByText("May be chargeable, AMPM will confirm")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("checkbox", { name: "Negotiate rates" }));
    await fireEvent.press(next());

    expect(screen.getByText("Check availability, Negotiate rates")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Send request" }));
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: "/portal/requests/[id]",
        params: { id: ENQUIRY_ID },
      }),
    );
    const sent = calls.find((call) => call.route === SEND);
    expect(sent?.body).toMatchObject({
      hotelIds: [HOTEL_ID],
      services: ["availability_check", "negotiation"],
      details: { dateFrom: "2099-02-14", dateTo: "2099-02-16", guestEstimate: 150 },
      asDraft: false,
    });
    await dismissToast();
  });

  it("keeps Next off while no hotel is chosen", async () => {
    await renderWizard({ target: { kind: "hotels", hotelIds: [] } }, wizardApi());
    expect(await screen.findByText(/Save hotels to your shortlist/)).toBeOnTheScreen();
    expect(next()).toBeDisabled();
  });

  it("saves the request as a draft and returns to the requests", async () => {
    const calls: FakeCall[] = [];
    await renderWizard({ target: { kind: "hotels", hotelIds: [HOTEL_ID] } }, wizardApi({}, calls));
    await fireEvent.press(next());
    await fillDetails();
    await fireEvent.press(screen.getByTestId("request-save-draft"));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/portal/requests"));
    expect(calls.find((call) => call.route === SEND)?.body).toMatchObject({ asDraft: true });
    await dismissToast();
  });

  it("opens a Hotel-team chat about the destination when the client wants help choosing", async () => {
    const calls: FakeCall[] = [];
    const chat = { "POST /chat/conversations": ok(conversation()) };
    await renderWizard(
      { target: { kind: "choose", destinationId: DESTINATION_ID } },
      wizardApi(chat, calls),
    );
    await fireEvent.press(next());
    await fillDetails();
    await fireEvent.press(next());
    await screen.findByText("Included in your plan");
    expect(screen.queryByTestId("request-save-draft")).toBeNull();
    await fireEvent.press(next());
    expect(await screen.findByText("Udaipur")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Start the chat" }));
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: "/portal/chat/[id]",
        params: { id: CONVERSATION_ID },
      }),
    );
    const opened = calls.find((call) => call.route === "POST /chat/conversations");
    expect(opened?.body).toMatchObject({
      destinationId: DESTINATION_ID,
      subject: "Help me choose a hotel in Udaipur",
    });
    expect(JSON.stringify(opened?.body)).toContain("Guests: about 150");
  });

  it("resumes a saved draft with what it held", async () => {
    const draft = {
      ...ENQUIRY,
      status: "draft",
      guestEstimate: 90,
      requestedServices: ["negotiation"],
      events: [],
    };
    const api = wizardApi({ [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(draft) });
    await renderWizard({ target: { kind: "hotels", hotelIds: [] }, draftId: ENQUIRY_ID }, api);
    expect(await screen.findByText("The Lake Pavilion")).toBeOnTheScreen();
    await fireEvent.press(next());
    expect(screen.getByDisplayValue("90")).toBeOnTheScreen();
    await fireEvent.press(next());
    expect(await screen.findByRole("checkbox", { name: "Negotiate rates" })).toBeChecked();
  });
});
