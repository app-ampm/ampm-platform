import { uiCopy } from "@ampm/ui";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor } from "../../test/render";
import { conversation, CONVERSATION_ID } from "../chat/chat.fixtures";
import { clientMe, hotelFixture, savedFixture } from "../hotels/hotels.test-utils";
import { AssistanceRequestScreen, type AssistanceRequestStart } from "./assistance-request-screen";
import {
  ENQUIRY,
  ENQUIRY_ID,
  fail,
  fakeApi,
  HOTEL,
  HOTEL_ID,
  ok,
  OTHER_HOTEL_ID,
  page,
  type FakeCall,
  type FakeResponse,
} from "./consultancy.fixtures";

const mockRouter = { back: jest.fn(), push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({
  useIsFocused: () => true,
  usePreventRemove: () => () => undefined,
  useRouter: () => mockRouter,
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const SEND = "POST /consultancy/assistance-requests";
const LIST = "GET /consultancy/enquiries";
const SAVED_ID = "018f0000-0000-7000-8000-0000000000a3";
const DESTINATION_ID = HOTEL.destination.id;
const FOR_ONE: AssistanceRequestStart = { target: { kind: "hotels", hotelIds: [HOTEL_ID] } };
const SERVICES = {
  items: [
    { key: "availability_check", name: "Check availability", chargeable: false },
    { key: "negotiation", name: "Negotiate rates", chargeable: true },
  ],
};

function askApi(overrides: Record<string, FakeResponse> = {}, calls: FakeCall[] = []) {
  return fakeApi(
    {
      [`GET /hotels/${HOTEL_ID}`]: ok(HOTEL),
      "GET /hotels/saved": ok(page([])),
      "GET /hotels/destinations": ok({ items: [{ ...HOTEL.destination, hotelCount: 3 }] }),
      "GET /consultancy/assistance-services": ok(SERVICES),
      [LIST]: ok(page([])),
      [SEND]: ok({ kind: "enquiries", items: [{ enquiry: ENQUIRY, existing: false }] }),
      ...overrides,
    },
    calls,
  );
}

async function renderAsk(start: AssistanceRequestStart, fetchImpl: typeof fetch) {
  await renderWithApi(<AssistanceRequestScreen start={start} />, fetchImpl);
}

const send = () => screen.getByTestId("request-send");
const sentTo = (calls: readonly FakeCall[], route: string) =>
  calls.find((call) => call.route === route)?.body;

async function fillWedding(): Promise<void> {
  await fireEvent.changeText(screen.getByTestId("request-first-night"), "2099-02-14");
  await fireEvent.changeText(screen.getByTestId("request-last-night"), "2099-02-16");
  await fireEvent.changeText(screen.getByTestId("request-guests"), "150");
}

async function dismissToast(): Promise<void> {
  await fireEvent.press(await screen.findByRole("button", { name: uiCopy.dismiss }));
}

beforeEach(() => {
  jest.clearAllMocks();
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 1440;
});

describe("AssistanceRequestScreen for someone who cannot ask (D-266)", () => {
  it("offers the plans instead of a form to a client without one", async () => {
    await renderAsk(FOR_ONE, askApi({ "GET /me": ok(clientMe([])) }));
    expect(await screen.findByText("Ask hotels once you have a plan")).toBeOnTheScreen();
    expect(screen.queryByTestId("request-send")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "See plans" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/portal");
  });
});

describe("AssistanceRequestScreen", () => {
  it("asks about the chosen hotel on one page and sends one request", async () => {
    const calls: FakeCall[] = [];
    await renderAsk(FOR_ONE, askApi({}, calls));
    expect(await screen.findByRole("header", { name: "The Lake Pavilion" })).toBeOnTheScreen();
    expect(send()).toBeDisabled();
    // Nothing on the empty form looks filled in.
    expect(screen.getByTestId("request-first-night")).toHaveProp("placeholder", "Choose a date");
    expect(screen.getByTestId("request-guests")).toHaveProp("placeholder", "e.g. 300");
    expect(
      screen.getByText("Add your dates and how many guests are coming to send this."),
    ).toBeOnTheScreen();
    await fillWedding();
    await fireEvent.press(screen.getByTestId("request-function-sangeet"));
    await fireEvent.changeText(screen.getByTestId("request-question"), "Is the lawn free?");

    // The rest is folded away until it is wanted.
    await fireEvent.press(screen.getByTestId("request-more"));
    expect(await screen.findByText("Included in your plan")).toBeOnTheScreen();
    expect(screen.getByText("May be chargeable, AMPM will confirm")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("checkbox", { name: "Negotiate rates" }));

    await fireEvent.press(send());
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: "/portal/requests/[id]",
        params: { id: ENQUIRY_ID },
      }),
    );
    expect(sentTo(calls, SEND)).toMatchObject({
      hotelIds: [HOTEL_ID],
      services: ["availability_check", "negotiation"],
      details: {
        dateFrom: "2099-02-14",
        dateTo: "2099-02-16",
        guestEstimate: 150,
        functionsSummary: "Sangeet",
        notesClient: "Is the lawn free?",
      },
      asDraft: false,
    });
    await dismissToast();
  });

  it("opens filled in from the last request, and keeps what is typed over it", async () => {
    const calls: FakeCall[] = [];
    await renderAsk(FOR_ONE, askApi({ [LIST]: ok(page([ENQUIRY])) }, calls));
    await waitFor(() =>
      expect(screen.getByTestId("request-first-night")).toHaveDisplayValue("12 Feb 2027"),
    );
    expect(screen.getByTestId("request-guests")).toHaveDisplayValue("300");
    expect(screen.getByTestId("request-function-wedding")).toBeSelected();
    await fireEvent.changeText(screen.getByTestId("request-guests"), "250");
    await fireEvent.press(send());
    await waitFor(() => expect(sentTo(calls, SEND)).toBeDefined());
    expect(sentTo(calls, SEND)).toMatchObject({
      details: { dateFrom: "2027-02-12", guestEstimate: 250, roomsRequired: 80 },
    });
    await dismissToast();
  });

  it("names a mistake at its own field and does not send it", async () => {
    await renderAsk(FOR_ONE, askApi());
    await fillWedding();
    await fireEvent.changeText(screen.getByTestId("request-last-night"), "2099-02-10");
    expect(screen.getByText("The last night can’t be before the first.")).toBeOnTheScreen();
    expect(send()).toBeDisabled();
  });

  it("asks which hotels when none is chosen, and cannot send until one is", async () => {
    const saved = savedFixture(hotelFixture({ id: HOTEL_ID }), SAVED_ID);
    await renderAsk(
      { target: { kind: "hotels", hotelIds: [] } },
      askApi({ "GET /hotels/saved": ok(page([saved])) }),
    );
    await fillWedding();
    expect(screen.getByText("Add a hotel to send this.")).toBeOnTheScreen();
    expect(send()).toBeDisabled();
    await fireEvent.press(await screen.findByTestId(`request-hotel-${HOTEL_ID}`));
    expect(send()).toBeEnabled();
  });

  it("says how to choose a hotel when none is saved", async () => {
    await renderAsk({ target: { kind: "hotels", hotelIds: [] } }, askApi());
    expect(
      await screen.findByText(
        "Save some hotels to ask about them here, or let AMPM help you choose.",
      ),
    ).toBeOnTheScreen();
  });

  it("asks other hotels in the same request", async () => {
    const calls: FakeCall[] = [];
    const other = { ...HOTEL, id: OTHER_HOTEL_ID, name: "Bagh Mahal" };
    const saved = savedFixture(hotelFixture({ id: OTHER_HOTEL_ID, name: "Bagh Mahal" }), SAVED_ID);
    await renderAsk(
      FOR_ONE,
      askApi(
        {
          "GET /hotels/saved": ok(page([saved])),
          [`GET /hotels/${OTHER_HOTEL_ID}`]: ok(other),
        },
        calls,
      ),
    );
    await fillWedding();
    await fireEvent.press(screen.getByRole("button", { name: "Ask other hotels too" }));
    await fireEvent.press(await screen.findByTestId(`request-hotel-${OTHER_HOTEL_ID}`));
    await fireEvent.press(send());
    await waitFor(() =>
      expect(sentTo(calls, SEND)).toMatchObject({ hotelIds: [HOTEL_ID, OTHER_HOTEL_ID] }),
    );
    await dismissToast();
  });

  it("saves the request for later and returns to the enquiries", async () => {
    const calls: FakeCall[] = [];
    await renderAsk(FOR_ONE, askApi({}, calls));
    expect(screen.getByTestId("request-save-draft")).toBeDisabled();
    await fillWedding();
    await fireEvent.press(screen.getByTestId("request-save-draft"));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/portal/requests"));
    expect(sentTo(calls, SEND)).toMatchObject({ asDraft: true });
    await dismissToast();
  });

  it("opens a chat about the place when the client wants help choosing", async () => {
    const calls: FakeCall[] = [];
    const chat = { "POST /chat/conversations": ok(conversation()) };
    await renderAsk(
      { target: { kind: "choose", destinationId: DESTINATION_ID } },
      askApi(chat, calls),
    );
    expect(await screen.findByText("Hotels in Udaipur")).toBeOnTheScreen();
    await fillWedding();
    // Nothing to keep for later: the chat is the request.
    expect(screen.queryByTestId("request-save-draft")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Start the chat" }));
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith({
        pathname: "/portal/chat/[id]",
        params: { id: CONVERSATION_ID },
      }),
    );
    const opened = sentTo(calls, "POST /chat/conversations");
    expect(opened).toMatchObject({
      destinationId: DESTINATION_ID,
      subject: "Help me choose a hotel in Udaipur",
    });
    expect(JSON.stringify(opened)).toContain("Guests: about 150");
  });

  it("resumes a saved draft with what it held", async () => {
    const draft = {
      ...ENQUIRY,
      status: "draft",
      guestEstimate: 90,
      requestedServices: ["negotiation"],
      events: [],
    };
    const api = askApi({ [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(draft) });
    await renderAsk({ target: { kind: "hotels", hotelIds: [] }, draftId: ENQUIRY_ID }, api);
    expect(await screen.findByRole("header", { name: "The Lake Pavilion" })).toBeOnTheScreen();
    expect(screen.getByDisplayValue("90")).toBeOnTheScreen();
    // It asks for more than the usual, so that part stands open.
    expect(await screen.findByRole("checkbox", { name: "Negotiate rates" })).toBeChecked();
  });

  it("says a draft is gone when the API answers 404", async () => {
    await renderAsk({ target: { kind: "hotels", hotelIds: [] }, draftId: ENQUIRY_ID }, askApi());
    expect(await screen.findByText("Draft not found")).toBeOnTheScreen();
  });

  it("keeps what was entered when it could not be sent", async () => {
    const api = askApi({ [SEND]: fail(409, "conflict", "This hotel has your enquiry already.") });
    await renderAsk(FOR_ONE, api);
    await fillWedding();
    await fireEvent.press(send());
    expect(await screen.findByText("This hotel has your enquiry already.")).toBeOnTheScreen();
    expect(screen.getByTestId("request-guests")).toHaveDisplayValue("150");
    expect(send()).toBeEnabled();
    await dismissToast();
  });

  it("says it was not sent when there is no signal", async () => {
    const api = askApi();
    await renderAsk(FOR_ONE, (input, init) =>
      init?.method === "POST" ? Promise.reject(new Error("no network")) : api(input, init),
    );
    await fillWedding();
    await fireEvent.press(send());
    expect(await screen.findByText(/hasn’t been sent/)).toBeOnTheScreen();
    await dismissToast();
  });
});

describe("AssistanceRequestScreen on a phone", () => {
  beforeEach(() => {
    mockWindow.width = 390;
  });

  it("keeps the two nights behind one row, and sends from the foot of the screen", async () => {
    const calls: FakeCall[] = [];
    await renderAsk(FOR_ONE, askApi({}, calls));
    expect(await screen.findByText("The Lake Pavilion, Udaipur")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Dates: Choose" }));
    await fireEvent.changeText(await screen.findByTestId("request-first-night"), "2099-02-14");
    await fireEvent.changeText(screen.getByTestId("request-last-night"), "2099-02-16");
    await fireEvent.press(screen.getByTestId("request-dates-done"));
    expect(screen.getByRole("button", { name: "Dates: 14–16 Feb 2099" })).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("request-guests"), "150");
    await fireEvent.press(screen.getByTestId("request-flexible"));
    await fireEvent.press(screen.getByRole("button", { name: "Send to AMPM" }));
    await waitFor(() =>
      expect(sentTo(calls, SEND)).toMatchObject({
        details: { dateFrom: "2099-02-14", datesFlexible: true, guestEstimate: 150 },
      }),
    );
    await dismissToast();
  });

  it("says under the dates row that the last request's stay has passed, until later nights are given (D-264)", async () => {
    const passed = "This day has passed. Enter today or a later day.";
    const old = { ...ENQUIRY, dateFrom: "2020-02-12", dateTo: "2020-02-14" };
    await renderAsk(FOR_ONE, askApi({ [LIST]: ok(page([old])) }));
    expect(await screen.findByText(passed)).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Send to AMPM" })).toBeDisabled();
    await fireEvent.press(screen.getByRole("button", { name: "Dates: Choose" }));
    await fireEvent.changeText(await screen.findByTestId("request-first-night"), "2099-02-14");
    await fireEvent.changeText(screen.getByTestId("request-last-night"), "2099-02-16");
    // The nights are on the request as they are typed, so the cross closes their sheet as Done does.
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText(passed)).toBeNull();
    expect(screen.getByRole("button", { name: "Send to AMPM" })).toBeEnabled();
  });
});
