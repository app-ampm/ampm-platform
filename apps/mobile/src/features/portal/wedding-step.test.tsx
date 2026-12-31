import { formRound } from "@ampm/ui/testing";

import { renderWithApi } from "../../test/api";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { ME_LOCKED, WEDDING, jsonResponse, portalApi, renderPortal } from "./portal.fixtures";
import type * as RouterStub from "./portal.test-router";
import { WeddingDetailsScreen } from "./wedding-details-screen";
import { WeddingScreen } from "./wedding-screen";

const mockPush = jest.fn();
const mockBack = jest.fn();
// The shared Link renders Expo Router's: the stub presses it through to `push` (portal.test-router).
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("./portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: jest.fn(),
    back: () => mockBack(),
  }),
);

beforeEach(() => {
  mockPush.mockClear();
  mockBack.mockClear();
});

const FROM_ENQUIRY = {
  ...WEDDING,
  brideName: null,
  groomName: null,
  tentativeDateTo: null,
  confirmedAt: null,
};

/** The portal's fake API, recording each wedding PUT's body and answering with the saved details. */
function weddingApi(start: typeof FROM_ENQUIRY | typeof WEDDING) {
  const sent: unknown[] = [];
  let details: unknown = start;
  const base = portalApi(ME_LOCKED, {
    "GET /crm/portal/wedding": () => jsonResponse({ data: details }),
  });
  const fetchImpl: typeof fetch = async (input, init) => {
    if (init?.method === "PUT") {
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      sent.push(body);
      details = { ...body, confirmedAt: "2026-12-20T12:00:00.000Z" };
      return jsonResponse({ data: details });
    }
    return base(input, init);
  };
  return { fetchImpl, sent };
}

describe("The Your wedding step (CP-11, Q2, D-218)", () => {
  it("asks about the wedding before the plans, then shows them once it is saved", async () => {
    const api = weddingApi(FROM_ENQUIRY);
    await renderPortal(api.fetchImpl);
    expect(await screen.findByTestId("wedding-form")).toBeOnTheScreen();
    expect(screen.getByLabelText("Opening your hotels")).toHaveAccessibilityValue({
      text: "0 of 3 done",
    });
    expect(screen.queryByText("Pay ₹50,000")).toBeNull();
    // What the enquiry said is already filled in.
    expect(screen.getByDisplayValue("Udaipur")).toBeOnTheScreen();
    expect(screen.getByTestId("wedding-submit")).toBeDisabled();
    const form = within(formRound(screen.getByTestId("wedding-bride")));
    expect(form.getByTestId("wedding-submit")).toBeOnTheScreen();
    expect(screen.getByTestId("wedding-needed")).toHaveTextContent(
      /the bride’s name, the groom’s name/,
    );

    await fireEvent.changeText(screen.getByTestId("wedding-bride"), "Ananya");
    await fireEvent.changeText(screen.getByTestId("wedding-groom"), "Rohan");
    await fireEvent.press(screen.getByRole("tab", { name: "Call" }));
    expect(screen.queryByTestId("wedding-needed")).toBeNull();
    await fireEvent.press(screen.getByTestId("wedding-submit"));

    expect(await screen.findByText("Pay ₹50,000")).toBeOnTheScreen();
    expect(api.sent).toEqual([
      {
        brideName: "Ananya",
        groomName: "Rohan",
        preferredLocations: "Udaipur",
        tentativeDateFrom: "2027-02-12",
        tentativeDateTo: null,
        contactPreference: "phone",
      },
    ]);
    expect(screen.getByLabelText("Opening your hotels")).toHaveAccessibilityValue({
      text: "1 of 3 done",
    });
    expect(screen.getByText("Ananya & Rohan")).toBeOnTheScreen();
  });

  it("shows the confirmed details with the way to change them", async () => {
    await renderPortal(weddingApi(WEDDING).fetchImpl);
    expect(await screen.findByTestId("wedding-summary")).toBeOnTheScreen();
    expect(screen.getByText("12–14 Feb 2027, Udaipur")).toBeOnTheScreen();
    expect(screen.getByText("We’ll reach you by WhatsApp")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("edit-wedding-link"));
    expect(mockPush).toHaveBeenCalledWith("/portal/wedding/details");
  });

  it("saves a change on its own page and goes back", async () => {
    const api = weddingApi(WEDDING);
    await renderWithApi(<WeddingDetailsScreen />, api.fetchImpl);
    await fireEvent.changeText(await screen.findByDisplayValue("Udaipur"), "Udaipur or Goa");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(api.sent).toEqual([expect.objectContaining({ preferredLocations: "Udaipur or Goa" })]);
  });
});

describe("the Wedding tab until AMPM is appointed (App-WeddingLocked)", () => {
  it("shows what opens and takes a client to the chat to ask", async () => {
    await renderWithApi(<WeddingScreen />, portalApi(ME_LOCKED));
    expect(
      await screen.findByRole("header", { name: "This opens when AMPM plans your wedding" }),
    ).toBeOnTheScreen();
    expect(screen.getByText("Guests, rooms and travel")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Talk to AMPM about it" }));
    expect(mockPush).toHaveBeenCalledWith("/portal/chat/new");
  });
});
