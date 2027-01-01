import { useEffect, useState } from "react";
import type * as ReactModule from "react";

import { act, fireEvent, screen, waitFor, within } from "../../test/render";
import {
  CLIENT_NAME,
  ENQUIRY_ID,
  SECOND_ENQUIRY_ID,
  detailFixture,
  eventFixture,
  ok,
  renderWithApi,
  routedFetch,
  workspaceRoutes,
} from "./consultancy-admin.test-utils";
import { StaffEnquiriesListScreen } from "./enquiries-list-screen";
import { StaffEnquiryDetailScreen } from "./enquiry-detail-screen";

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  setParams: jest.fn(),
  dismissTo: jest.fn(),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that
 * read the width, as React Native's own hook does. (A plain width mock passes falsely: the compiled
 * components would not re-render.)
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

/** Resizes the window, telling every component that reads it (a tablet turning, a window resized). */
async function resizeTo(width: number): Promise<void> {
  await act(() => {
    mockWindow.width = width;
    mockWindow.listeners.forEach((listener) => listener());
  });
}

/** The composition did switch: the steps have their names in the bar from 768; on a phone they are only read out. */
async function stepName(): Promise<string> {
  const bar = within(await screen.findByTestId("enquiry-pipeline"));
  return String(bar.getByText("New").props.className);
}

const expectDesktop = async () => expect(await stepName()).not.toContain("sr-only");
const expectPhone = async () => expect(await stepName()).toContain("sr-only");

const EVENTS = [
  eventFixture({ eventType: "hotel_response", summary: "The lawn is free on the 13th." }),
  eventFixture({
    id: "018f0000-0000-7000-8000-0000000007c2",
    eventType: "negotiation_note",
    summary: "15% off for 60 rooms.",
    internalOnly: true,
  }),
];

async function renderDetail(width: number): Promise<void> {
  mockWindow.width = width;
  const routes = workspaceRoutes(detailFixture({ events: EVENTS }));
  await renderWithApi(<StaffEnquiryDetailScreen enquiryId={ENQUIRY_ID} />, routedFetch(routes));
  await screen.findByText("Open client account");
}

/** Opens one of the enquiry's tabs. */
async function openTab(name: "The request" | "Booking"): Promise<void> {
  await fireEvent.press(await screen.findByRole("tab", { name }));
}

beforeEach(() => jest.clearAllMocks());

describe("The open enquiry across 1024", () => {
  it("keeps the team's note being written, both ways", async () => {
    await renderDetail(1440);
    await fireEvent.press(await screen.findByRole("button", { name: "Add a team note" }));
    await fireEvent.changeText(screen.getByTestId("internal-note-text"), "GM away until Monday");
    await resizeTo(390);
    await expectPhone();
    expect(screen.getByTestId("internal-note-text")).toHaveDisplayValue("GM away until Monday");
    await resizeTo(1440);
    await expectDesktop();
    expect(screen.getByTestId("internal-note-text")).toHaveDisplayValue("GM away until Monday");
  });

  it("keeps an agreement being drafted, both ways", async () => {
    await renderDetail(1440);
    await openTab("Booking");
    await fireEvent.press(await screen.findByRole("button", { name: "New agreement" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Rate negotiation" }));
    await fireEvent.changeText(screen.getByTestId("agreement-scope"), "Negotiate room rates");
    await resizeTo(390);
    await expectPhone();
    expect(screen.getByTestId("agreement-scope")).toHaveDisplayValue("Negotiate room rates");
    expect(screen.getByRole("button", { name: "Rate negotiation" })).toBeSelected();
    await resizeTo(1440);
    await expectDesktop();
    expect(screen.getByTestId("agreement-scope")).toHaveDisplayValue("Negotiate room rates");
    expect(screen.getByRole("button", { name: "Rate negotiation" })).toBeSelected();
  });

  it("keeps a site visit being planned, from a phone to a desktop and back", async () => {
    await renderDetail(390);
    await openTab("Booking");
    await fireEvent.press(await screen.findByRole("button", { name: "New site visit" }));
    await fireEvent.changeText(screen.getByTestId("visit-attendees"), "Couple and planner");
    await resizeTo(1440);
    await expectDesktop();
    expect(screen.getByTestId("visit-attendees")).toHaveDisplayValue("Couple and planner");
    await resizeTo(390);
    await expectPhone();
    expect(screen.getByTestId("visit-attendees")).toHaveDisplayValue("Couple and planner");
  });

  it("keeps a milestone being added, from a phone to a desktop and back", async () => {
    await renderDetail(390);
    await openTab("Booking");
    await fireEvent.press(await screen.findByRole("button", { name: "New milestone" }));
    await fireEvent.press(screen.getByRole("button", { name: "Advance payment" }));
    await fireEvent.changeText(screen.getByTestId("milestone-amount"), "2,50,000");
    await resizeTo(1440);
    await expectDesktop();
    expect(screen.getByRole("button", { name: "Advance payment" })).toBeSelected();
    expect(screen.getByTestId("milestone-amount")).toHaveDisplayValue("2,50,000");
    await resizeTo(390);
    await expectPhone();
    expect(screen.getByTestId("milestone-amount")).toHaveDisplayValue("2,50,000");
  });

  it("keeps the open tab and the thread's switch where they were set, both ways", async () => {
    await renderDetail(1440);
    await fireEvent.press(await screen.findByRole("tab", { name: "Team only" }));
    expect(screen.queryByText("The lawn is free on the 13th.")).toBeNull();
    await resizeTo(390);
    await expectPhone();
    expect(screen.getByRole("tab", { name: "The request" })).toBeSelected();
    expect(screen.getByRole("tab", { name: "Team only" })).toBeSelected();
    expect(screen.getByText("15% off for 60 rooms.")).toBeOnTheScreen();
    expect(screen.queryByText("The lawn is free on the 13th.")).toBeNull();
    await resizeTo(1440);
    await expectDesktop();
    expect(screen.getByRole("tab", { name: "Team only" })).toBeSelected();
    expect(screen.queryByText("The lawn is free on the 13th.")).toBeNull();
  });
});

describe("The open enquiry as a route", () => {
  it("keeps a hotel's reply being added while an iPad turns: 1440 → 820 → 1440", async () => {
    await renderDetail(1440);
    await screen.findByTestId("activity-team-words");
    await fireEvent.changeText(screen.getByTestId("activity-team-words"), "Free, net rate 18,000");
    await resizeTo(820);
    expect(screen.getByTestId("activity-team-words")).toHaveDisplayValue("Free, net rate 18,000");
    await resizeTo(1440);
    await expectDesktop();
    expect(screen.getByTestId("activity-team-words")).toHaveDisplayValue("Free, net rate 18,000");
  });

  it("turns the queue from stages one under another into columns when it widens past 1024", async () => {
    mockWindow.width = 820;
    await renderWithApi(<StaffEnquiriesListScreen />, routedFetch(workspaceRoutes()));
    expect(await screen.findByText(CLIENT_NAME)).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-queue-board")).toBeNull();
    await resizeTo(1180);
    expect(await screen.findByTestId("enquiry-queue-board")).toBeOnTheScreen();
    expect(screen.getByText(CLIENT_NAME)).toBeOnTheScreen();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("starts afresh when the address changes to another request on the same page", async () => {
    mockWindow.width = 1440;
    const second = detailFixture({
      id: SECOND_ENQUIRY_ID,
      status: "awaiting_hotel",
      functionsSummary: "Engagement lunch",
    });
    const routes = {
      ...workspaceRoutes(),
      [`GET /consultancy-admin/enquiries/${SECOND_ENQUIRY_ID}`]: () => ok(second),
    };
    // Open the second first, so its record is cached when the address comes back to it: the
    // page then has its data at once, and only its key keeps the first one's draft from following.
    await renderWithApi(<AddressHarness startId={SECOND_ENQUIRY_ID} />, routedFetch(routes));
    expect(await screen.findByTestId("enquiry-request-card")).toHaveTextContent(/Engagement lunch/);
    await act(() => mockRouter.setParams({ id: ENQUIRY_ID }));
    await waitFor(() =>
      expect(screen.getByTestId("enquiry-request-card")).toHaveTextContent(/Sangeet, wedding/),
    );
    await fireEvent.press(await screen.findByRole("button", { name: "Add a team note" }));
    await fireEvent.changeText(screen.getByTestId("internal-note-text"), "GM away until Monday");
    await act(() => mockRouter.setParams({ id: SECOND_ENQUIRY_ID }));
    await waitFor(() =>
      expect(screen.getByTestId("enquiry-request-card")).toHaveTextContent(/Engagement lunch/),
    );
    // The first enquiry's unsaved note does not follow into the second.
    expect(screen.queryByTestId("internal-note-text")).toBeNull();
  });
});

/** A request's route whose id `setParams` changes, as the router does. */
function AddressHarness({ startId }: { readonly startId: string }) {
  const [id, setId] = useState(startId);
  useEffect(() => {
    mockRouter.setParams.mockImplementation((params: { readonly id: string }) => setId(params.id));
  }, []);
  return <StaffEnquiryDetailScreen enquiryId={id} />;
}
