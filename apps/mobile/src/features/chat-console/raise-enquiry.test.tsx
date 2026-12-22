import { AppError, type ConversationEnquiryResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { jsonResponse, ok, renderWithApi } from "../../test/api";
import { fireEvent, screen, waitFor } from "../../test/render";
import { chatMessage } from "../chat/chat.fixtures";
import { hotelStaffViewFixture } from "../hotels-admin/hotels-admin.test-utils";
import { ChatConversationScreen } from "./chat-conversation-screen";
import { consoleApi, CONTEXT, staff, THREAD, WAITING } from "./chat-console.fixtures";
import { clientMessageOptions, raiseFailure } from "./raise-enquiry";

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  setParams: jest.fn(),
  dismissTo: jest.fn(),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true }));
jest.mock("socket.io-client", () => ({
  io: () => ({
    connected: false,
    active: false,
    on: jest.fn(),
    off: jest.fn(),
    emit: jest.fn(),
    connect: jest.fn(),
    disconnect: jest.fn(),
  }),
}));

const HOTEL_ID = "018f0000-0000-7000-8000-00000000beef";
const ENQUIRY_ID = "018f0000-0000-7000-8000-0000000004e1";
// A conversation the client opened from a hotel (CP-20): the enquiry's hotel is already known.
const ABOUT_HOTEL = { ...WAITING, topic: "hotel" as const, hotelId: HOTEL_ID };
const RAISED: ConversationEnquiryResponse = {
  enquiryId: ENQUIRY_ID,
  existing: false,
  conversation: { ...ABOUT_HOTEL, hotelEnquiryId: ENQUIRY_ID },
};

beforeEach(() => {
  Object.values(mockRouter).forEach((fn) => fn.mockReset());
  setAccessToken("signed-in-token");
});

/** On a phone, what a chat may become is in the client's sheet; it is there once the client's part is. */
async function showClient() {
  await fireEvent.press(await screen.findByTestId("console-show-client"));
  await screen.findByTestId("console-client-panel");
}

async function openSheet() {
  await showClient();
  await fireEvent.press(await screen.findByTestId("console-raise-enquiry"));
  await fireEvent.changeText(screen.getByTestId("request-first-night"), "2099-11-20");
  await fireEvent.changeText(screen.getByTestId("request-last-night"), "2099-11-22");
  await fireEvent.changeText(screen.getByTestId("request-guests"), "250");
}

describe("Make it an enquiry (TW-98, D-225)", () => {
  it("raises the client's enquiry from their message about the conversation's hotel", async () => {
    const writes: string[] = [];
    const context = { ...CONTEXT, hotel: { id: HOTEL_ID, name: "The Lake Pavilion" } };
    const api = consoleApi(
      staff(["SM"]),
      writes,
      "ok",
      {
        [`POST ${THREAD}/enquiry`]: () => ok(RAISED),
        [`GET ${THREAD}/context`]: () => ok(context),
      },
      ABOUT_HOTEL,
    );
    await renderWithApi(<ChatConversationScreen conversationId={WAITING.id} view="waiting" />, api);
    await openSheet();
    expect((await screen.findAllByText("The Lake Pavilion")).length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByText("Send enquiry"));
    await waitFor(() => expect(writes.some((write) => write.startsWith("POST"))).toBe(true));
    const sent = JSON.parse(
      writes
        .find((write) => write.includes("/enquiry"))!
        .split(" ")
        .slice(2)
        .join(" "),
    );
    expect(sent).toMatchObject({
      enquiry: {
        hotelId: HOTEL_ID,
        dateFrom: "2099-11-20",
        dateTo: "2099-11-22",
        guestEstimate: 250,
        notesClient: "Is March free?",
      },
    });
  });

  it("asks for the hotel when the conversation is about none, and shows the API's reason", async () => {
    const writes: string[] = [];
    const hotels = { items: [hotelStaffViewFixture({ id: HOTEL_ID })], nextCursor: null };
    const api = consoleApi(staff(["SM"]), writes, "ok", {
      "GET /hotels-admin/hotels": () => ok(hotels),
      [`POST ${THREAD}/enquiry`]: () =>
        jsonResponse(
          {
            error: {
              code: "validation_failed",
              message: "Validation failed",
              details: [
                { path: "messageId", message: "This client cannot request hotel assistance" },
              ],
            },
          },
          400,
        ),
    });
    await renderWithApi(<ChatConversationScreen conversationId={WAITING.id} view="waiting" />, api);
    await openSheet();
    expect(screen.getByText("Send enquiry")).toBeDisabled();
    await fireEvent.press(await screen.findByTestId(`raise-enquiry-hotel-${HOTEL_ID}`));
    await fireEvent.press(screen.getByText("Send enquiry"));
    expect(
      await screen.findByText("This client cannot request hotel assistance"),
    ).toBeOnTheScreen();
  });

  it("offers nothing once the conversation is about an enquiry", async () => {
    const linked = { ...ABOUT_HOTEL, hotelEnquiryId: ENQUIRY_ID };
    const api = consoleApi(staff(["SM"]), [], "ok", {}, linked);
    await renderWithApi(<ChatConversationScreen conversationId={WAITING.id} view="waiting" />, api);
    expect(await screen.findByText("Is March free?")).toBeOnTheScreen();
    await showClient();
    expect(screen.queryByTestId("console-raise-enquiry")).toBeNull();
  });

  it("offers nothing to the Super Admin, whom §7 leaves out of sending for a client (D-229)", async () => {
    const api = consoleApi(staff(["SA"]), [], "ok");
    await renderWithApi(<ChatConversationScreen conversationId={WAITING.id} view="waiting" />, api);
    expect(await screen.findByText("Is March free?")).toBeOnTheScreen();
    await showClient();
    expect(screen.queryByTestId("console-raise-enquiry")).toBeNull();
  });

  it("offers nothing to a role that may only read enquiries", async () => {
    const api = consoleApi(staff(["FA"]), [], "refused");
    await renderWithApi(<ChatConversationScreen conversationId={WAITING.id} view="waiting" />, api);
    expect(await screen.findByText("Is March free?")).toBeOnTheScreen();
    await showClient();
    expect(screen.queryByTestId("console-raise-enquiry")).toBeNull();
  });
});

describe("clientMessageOptions and raiseFailure", () => {
  it("lists the client's own messages, newest first, by their opening words", () => {
    const options = clientMessageOptions([
      chatMessage({
        id: "a",
        senderType: "client",
        body: "First",
        createdAt: "2026-12-01T10:00:00Z",
      }),
      chatMessage({
        id: "b",
        senderType: "staff",
        body: "Hello",
        createdAt: "2026-12-01T10:05:00Z",
      }),
      chatMessage({
        id: "c",
        senderType: "client",
        body: "x".repeat(80),
        createdAt: "2026-12-01T10:10:00Z",
      }),
    ]);
    expect(options.map((option) => option.value)).toEqual(["c", "a"]);
    expect(options[0]?.label).toHaveLength(60);
  });

  it("keeps the draft offline and otherwise names the first reason", () => {
    expect(raiseFailure(new AppError("network_error", "offline"))).toEqual({
      isOffline: true,
      errorText: undefined,
    });
    const refused = new AppError("conflict", "This conversation is already about an enquiry");
    expect(raiseFailure(refused).errorText).toBe("This conversation is already about an enquiry");
    expect(raiseFailure(null)).toEqual({ isOffline: false, errorText: undefined });
  });
});
