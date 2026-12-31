import type * as ReactModule from "react";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  CLIENT_NAME,
  ENQUIRY_ID,
  HOTEL_ID,
  HOTEL_NAME,
  SECOND_ENQUIRY_ID,
  detailFixture,
  eventFixture,
  failure,
  page,
  renderWithApi,
  routedFetch,
  workspaceRoutes,
  type SentRequest,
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
jest.mock("expo-router", () => {
  const react = jest.requireActual<typeof ReactModule>("react");
  return {
    useRouter: () => mockRouter,
    // The screen under test is the focused one: its focus effect runs as an effect does.
    useFocusEffect: function useMockFocusEffect(effect: () => void) {
      react.useEffect(effect, [effect]);
    },
  };
});

/**
 * The window, as a store its readers subscribe to (as React Native's own hook is): its width picks
 * the composition, the queue beside the enquiry from 1024, one at a time below.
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

const EVENTS = [
  eventFixture({ eventType: "hotel_response", summary: "The lawn is free on the 13th." }),
];
const LIST = "GET /consultancy-admin/enquiries";

/** Waits until the enquiry, its client account and the stage counts have arrived, so nothing lands later. */
async function settled(): Promise<void> {
  await screen.findAllByText(HOTEL_NAME);
  await screen.findByText("Open client account");
  // The queue and its counts are beside the enquiry at a desk only.
  if (screen.queryByTestId("enquiry-queue-panel")) await screen.findByText("Proposal 2, sent");
}

async function renderList(routes = workspaceRoutes(), sent: SentRequest[] = []): Promise<void> {
  await renderWithApi(<StaffEnquiriesListScreen />, routedFetch(routes, sent));
}

async function renderDetail(sent: SentRequest[] = []): Promise<void> {
  const routes = workspaceRoutes(detailFixture({ events: EVENTS }));
  await renderWithApi(
    <StaffEnquiryDetailScreen enquiryId={ENQUIRY_ID} />,
    routedFetch(routes, sent),
  );
  await settled();
}

const isText = (child: unknown): child is string => typeof child === "string";

/** The words of every heading inside an element, in reading order. */
function headings(container: Parameters<typeof within>[0]): string[] {
  return within(container)
    .getAllByRole("header")
    .map((heading) => [heading.props.children].flat().filter(isText).join(""));
}

beforeEach(() => {
  jest.clearAllMocks();
  mockWindow.width = 1440;
});

describe("The queue's page from 1024 (Admin-Enquiries)", () => {
  it("is replaced by the first enquiry's page once the queue has loaded", async () => {
    await renderList();
    const queue = await screen.findByTestId("enquiry-queue-panel");
    expect(await within(queue).findByText(CLIENT_NAME)).toBeOnTheScreen();
    expect(await screen.findByText("Two open, one with nobody on it yet")).toBeOnTheScreen();
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}`),
    );
    expect(mockRouter.push).not.toHaveBeenCalled();
    // Until that page arrives, the pane holds the enquiry's shapes; nothing is selected yet.
    expect(screen.getByTestId("staff-enquiry-loading")).toBeOnTheScreen();
    expect(screen.getByTestId(`enquiry-card-${ENQUIRY_ID}`)).not.toBeSelected();
    expect(screen.queryByLabelText("Back to enquiries")).toBeNull();
  });

  it("says nothing is open beside an empty queue, and opens nothing", async () => {
    await renderList({ [LIST]: () => page([]) });
    expect(await screen.findByText("No hotel enquiries yet")).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("enquiry-none-open")).getByText("No enquiry open"),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("staff-enquiry-loading")).toBeNull();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("says nothing can open beside a queue that failed to load", async () => {
    await renderList({ [LIST]: () => failure("internal", 500) });
    expect(
      await screen.findByText("Nothing can open here until the list loads."),
    ).toBeOnTheScreen();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("loads the queue and the enquiry in their own panels", async () => {
    await renderWithApi(<StaffEnquiriesListScreen />, () => new Promise<Response>(() => {}));
    const queue = screen.getByTestId("enquiry-queue-panel");
    expect(within(queue).getByTestId("staff-enquiries-loading")).toBeOnTheScreen();
    expect(screen.getByTestId("staff-enquiry-loading")).toBeOnTheScreen();
  });

  it("shows the queue alone on a phone's page, opening nothing and pushing a tapped row", async () => {
    mockWindow.width = 390;
    const sent: SentRequest[] = [];
    await renderList(workspaceRoutes(), sent);
    expect(await screen.findByText(CLIENT_NAME)).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-queue-panel")).toBeNull();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(sent.map((request) => request.path)).not.toContain(
      `/consultancy-admin/enquiries/${ENQUIRY_ID}`,
    );
    await fireEvent.press(screen.getByText(CLIENT_NAME));
    expect(mockRouter.push).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}`);
  });
});

describe("An enquiry's page from 1024 (Admin-Enquiries)", () => {
  it("changes the selection in place: setParams, never a new screen", async () => {
    await renderDetail();
    const own = screen.getByTestId(`enquiry-card-${ENQUIRY_ID}`);
    expect(own).toBeSelected();
    await fireEvent.press(own);
    expect(mockRouter.setParams).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId(`enquiry-card-${SECOND_ENQUIRY_ID}`));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ id: SECOND_ENQUIRY_ID });
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it("marks the open card as the current one, not by its line alone", async () => {
    await renderDetail();
    const own = screen.getByTestId(`enquiry-card-${ENQUIRY_ID}`);
    expect(own).toHaveProp("aria-current", "true");
    expect(own.props.className).toContain("border-brand");
    const other = screen.getByTestId(`enquiry-card-${SECOND_ENQUIRY_ID}`);
    expect(other).not.toHaveProp("aria-current", "true");
    expect(other).not.toBeSelected();
    expect(other.props.className).not.toContain("border-brand");
  });

  it("fills each card from the queue's own page, asking for no names per card", async () => {
    const sent: SentRequest[] = [];
    await renderDetail(sent);
    const card = screen.getByTestId(`enquiry-card-${ENQUIRY_ID}`);
    expect(within(card).getByText(HOTEL_NAME)).toBeOnTheScreen();
    expect(within(card).getByText(CLIENT_NAME)).toBeOnTheScreen();
    expect(within(card).getByText("12 to 14 February 2027, 300 guests")).toBeOnTheScreen();
    expect(within(card).getByText("Unassigned")).toBeOnTheScreen();
    const other = screen.getByTestId(`enquiry-card-${SECOND_ENQUIRY_ID}`);
    expect(within(other).getByText("Proposal 2, sent")).toBeOnTheScreen();
    expect(other).toHaveAccessibleName(
      /^Rose Fort Palace, Kapoor family, 12 to 14 February 2027, 80 guests, Awaiting hotel/,
    );
    // The names come with the queue: one account read and one hotel's, both for the open enquiry (its
    // contacts, its place and number); none for the other card.
    const reads = sent
      .map(({ path }) => path)
      .filter((path) => /^\/(hotels-admin\/hotels|crm\/accounts)\/[^/]+$/.test(path));
    expect(reads).toContain(`/hotels-admin/hotels/${HOTEL_ID}`);
    expect(reads).toHaveLength(2);
  });

  it("puts a chosen stage in the address beside the open enquiry, which stays open", async () => {
    await renderDetail();
    const filters = screen.getByTestId("enquiry-stage-filter");
    await fireEvent.press(within(filters).getByRole("button", { name: /^With hotel/ }));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ stage: "with_hotel" });
    expect(mockRouter.setParams).not.toHaveBeenCalledWith(
      expect.objectContaining({ id: expect.anything() }),
    );
    expect(screen.getByTestId("enquiry-pane")).toBeOnTheScreen();
  });

  it("opens the first enquiry of the stage in the address, carrying the stage along", async () => {
    await renderWithApi(<StaffEnquiriesListScreen stage="new" />, routedFetch(workspaceRoutes()));
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}?stage=new`),
    );
  });

  it("carries the owner filter onto the first enquiry it opens", async () => {
    await renderWithApi(
      <StaffEnquiriesListScreen stage="new" assignee="unassigned" />,
      routedFetch(workspaceRoutes()),
    );
    await waitFor(() =>
      expect(mockRouter.replace).toHaveBeenCalledWith(
        `/enquiries/${ENQUIRY_ID}?stage=new&assignee=unassigned`,
      ),
    );
  });

  it("frames the enquiry as its heading and tabs, each tab holding its own sections", async () => {
    await renderDetail();
    const pane = screen.getByTestId("enquiry-pane");
    const heading = within(pane).getByTestId("enquiry-heading");
    expect(
      within(heading).getByText(`For ${CLIENT_NAME}, 12 to 14 February 2027, 300 guests`),
    ).toBeOnTheScreen();
    expect(within(heading).getByTestId("enquiry-chip")).toBeOnTheScreen();
    expect(within(pane).getByTestId("enquiry-pipeline")).toBeOnTheScreen();
    expect(headings(pane)).toEqual([
      HOTEL_NAME,
      "Proposal",
      "Where it stands",
      "What they asked for",
      "Who holds it",
      "The client",
    ]);
    await fireEvent.press(within(pane).getByRole("tab", { name: "Booking" }));
    // Past the sections' loading shapes (which carry the same titles) to the loaded sections.
    expect(
      await within(pane).findByText("No milestone yet. Add them once the hotel holds the dates."),
    ).toBeOnTheScreen();
    expect(headings(pane)).toEqual([
      HOTEL_NAME,
      "Service agreements",
      "Site visits",
      "Booking milestones",
    ]);
    await fireEvent.press(within(pane).getByRole("tab", { name: "Activity" }));
    expect(headings(pane)).toEqual([HOTEL_NAME, "Activity"]);
  });

  it("keeps the same parts on a phone, its round back button going to the queue", async () => {
    mockWindow.width = 390;
    await renderDetail();
    expect(screen.queryByTestId("enquiry-queue-panel")).toBeNull();
    expect(screen.queryByTestId("enquiries-header")).toBeNull();
    const pane = screen.getByTestId("enquiry-pane");
    expect(within(pane).getByTestId("enquiry-pipeline")).toBeOnTheScreen();
    // The chip is over the picture here, not in the heading.
    expect(within(pane).getByTestId("enquiry-chip")).toBeOnTheScreen();
    expect(
      within(within(pane).getByTestId("enquiry-heading")).queryByTestId("enquiry-chip"),
    ).toBeNull();
    await fireEvent.press(within(pane).getByRole("tab", { name: "Activity" }));
    expect(headings(pane)).toEqual([HOTEL_NAME, "Activity"]);
    await fireEvent.press(screen.getByLabelText("Back to enquiries"));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/enquiries");
  });
});
