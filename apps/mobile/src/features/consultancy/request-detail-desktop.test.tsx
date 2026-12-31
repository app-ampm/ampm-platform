import type * as ReactModule from "react";

import { setAccessToken } from "@/lib/session";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { act, fireEvent, screen, within } from "../../test/render";
import { clientMe } from "../hotels/hotels.test-utils";
import {
  DEPOSIT,
  ENQUIRY_DETAIL,
  ENQUIRY_ID,
  enquiryDetailApi as enquiryApi,
  fail,
  fakeApi,
  ok,
  page,
  PROPOSAL_ID,
  SHARED_PROPOSAL,
} from "./consultancy.fixtures";
import { RequestDetailScreen } from "./request-detail-screen";

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  canGoBack: jest.fn(() => true),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that read
 * the width, as React Native's own hook does. From 768 the enquiry stands in the desk's layout.
 */
const mockWindow = { width: 1440, listeners: new Set<() => void>() };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => {
  const react = jest.requireActual<typeof ReactModule>("react");
  const subscribe = (listener: () => void) => {
    mockWindow.listeners.add(listener);
    return () => mockWindow.listeners.delete(listener);
  };
  return {
    __esModule: true,
    default: function useMockWindowDimensions() {
      const width = react.useSyncExternalStore(subscribe, () => mockWindow.width);
      return { width, height: 900, scale: 2, fontScale: 1 };
    },
  };
});

/** Resizes the window, telling every component that reads it (a phone turned on its side, say). */
async function resizeTo(width: number): Promise<void> {
  await act(() => {
    mockWindow.width = width;
    mockWindow.listeners.forEach((listener) => listener());
  });
}

const PROPOSALS = `GET /consultancy/enquiries/${ENQUIRY_ID}/proposals`;
const MILESTONES = `GET /consultancy/enquiries/${ENQUIRY_ID}/milestones`;

async function renderDetail(fetchImpl: typeof fetch): Promise<void> {
  await renderWithApi(<RequestDetailScreen enquiryId={ENQUIRY_ID} />, fetchImpl);
}

/** Opens the client's note and leaves half a thought in it. */
async function startNote(): Promise<void> {
  await fireEvent.press(await screen.findByRole("button", { name: "Add a note" }));
  await fireEvent.changeText(await screen.findByLabelText("Your note"), "Half a thought");
}

beforeEach(() => {
  jest.clearAllMocks();
  setToday("2026-12-21T06:30:00.000Z");
  mockWindow.width = 1440;
});

describe("RequestDetailScreen at a desk", () => {
  it("puts the hotel on its picture, with every part of the enquiry around it", async () => {
    setAccessToken("signed-in-token");
    await renderDetail(enquiryApi({ "GET /me": ok(clientMe(["hotel_assistance"])) }));
    expect(await screen.findByRole("header", { name: "The Lake Pavilion" })).toBeOnTheScreen();
    expect(screen.getByText("12 to 14 February, 300 guests, 80 rooms")).toBeOnTheScreen();
    expect(screen.getByText("Sangeet, wedding, reception")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Add a note" })).toBeOnTheScreen();
    expect(await screen.findByTestId(`proposal-${PROPOSAL_ID}`)).toBeOnTheScreen();
    expect(screen.getByText("So far")).toBeOnTheScreen();
    expect(await screen.findByRole("link", { name: "Ask AMPM something" })).toBeOnTheScreen();
    expect(screen.getByTestId("enquiry-withdraw")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "My enquiries" }));
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("says what each line costs, by when to answer, and what a yes sets going", async () => {
    await renderDetail(
      enquiryApi({
        [PROPOSALS]: ok(page([{ ...SHARED_PROPOSAL, validUntil: "2027-01-09" }])),
        [MILESTONES]: ok(page([DEPOSIT])),
      }),
    );
    const paper = within(await screen.findByTestId(`proposal-${PROPOSAL_ID}`));
    expect(paper.getByText("Until 9 Jan")).toBeOnTheScreen();
    expect(paper.getByText("80 × ₹58,500")).toBeOnTheScreen();
    expect(
      await paper.findByText(
        "We book it with the hotel on these terms. You pay the deposit, ₹10,00,000, by 15 Jan.",
      ),
    ).toBeOnTheScreen();
    await fireEvent.press(paper.getByRole("link", { name: "Accept this proposal" }));
    expect(mockRouter.push).toHaveBeenCalledWith({
      pathname: "/portal/proposals/[id]/accept",
      params: { id: PROPOSAL_ID },
    });
  });

  it("names the steps where the proposal will be, until AMPM shares one", async () => {
    const asked = { ...ENQUIRY_DETAIL, status: "awaiting_hotel" as const };
    await renderDetail(
      enquiryApi({
        [`GET /consultancy/enquiries/${ENQUIRY_ID}`]: ok(asked),
        [PROPOSALS]: ok(page([])),
      }),
    );
    const standing = within(await screen.findByTestId("enquiry-standing"));
    expect(standing.getByText("We asked on 3 Nov.")).toBeOnTheScreen();
    expect(standing.getByLabelText("Asked, done")).toBeOnTheScreen();
    expect(standing.getByLabelText("Hotel checking, current step")).toBeOnTheScreen();
    expect(screen.queryByTestId("proposal-accept")).toBeNull();
  });

  it("says an enquiry outside the client's reach is not found, with a way back", async () => {
    await renderDetail(fakeApi({}));
    expect(await screen.findByText("We can’t find this enquiry")).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: "My enquiries" })).toBeOnTheScreen();
  });

  it("keeps a note being written when the window passes from phone to desk and back", async () => {
    mockWindow.width = 390;
    await renderDetail(enquiryApi());
    await startNote();
    await resizeTo(1440);
    // The layout did switch: the hotel is on its picture and the phone's header is gone.
    expect(screen.queryByRole("button", { name: "Back to my enquiries" })).toBeNull();
    expect(screen.getByLabelText("Your note")).toHaveDisplayValue("Half a thought");
    await resizeTo(390);
    expect(screen.getByRole("button", { name: "Back to my enquiries" })).toBeOnTheScreen();
    expect(screen.getByLabelText("Your note")).toHaveDisplayValue("Half a thought");
  });

  it("keeps a note, and a question being asked, while an iPad turns", async () => {
    await renderDetail(enquiryApi());
    await startNote();
    await resizeTo(820);
    expect(screen.getByLabelText("Your note")).toHaveDisplayValue("Half a thought");
    await fireEvent.press(screen.getByTestId("enquiry-withdraw"));
    expect(await screen.findByTestId("enquiry-withdraw-sheet-confirm")).toBeOnTheScreen();
    await resizeTo(1440);
    expect(screen.getByTestId("enquiry-withdraw-sheet-confirm")).toBeOnTheScreen();
  });

  it("keeps a no being asked about while a phone turns on its side", async () => {
    mockWindow.width = 390;
    await renderDetail(enquiryApi());
    await fireEvent.press(await screen.findByTestId("proposal-decline"));
    expect(await screen.findByTestId("proposal-decline-sheet-confirm")).toBeOnTheScreen();
    await resizeTo(844);
    expect(screen.getByTestId("proposal-decline-sheet-confirm")).toBeOnTheScreen();
  });

  it("still says where it stands when the proposals cannot be read", async () => {
    await renderDetail(enquiryApi({ [PROPOSALS]: fail(403, "forbidden") }));
    expect(await screen.findByTestId("enquiry-standing")).toBeOnTheScreen();
  });
});
