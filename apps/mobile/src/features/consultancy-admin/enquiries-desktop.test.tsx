import type * as ReactModule from "react";

import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, within } from "../../test/render";
import {
  CLIENT_NAME,
  ENQUIRY_ID,
  HOTEL_NAME,
  SECOND_ENQUIRY_ID,
  detailFixture,
  eventFixture,
  failure,
  ok,
  page,
  renderWithApi,
  routedFetch,
  workspaceRoutes,
  type SentRequest,
} from "./consultancy-admin.test-utils";
import { StaffEnquiriesListScreen } from "./enquiries-list-screen";
import { StaffEnquiryDetailScreen } from "./enquiry-detail-screen";
import type { QueueFilter } from "./queue-filter";

const mockRouter = {
  back: jest.fn(),
  replace: jest.fn(),
  push: jest.fn(),
  setParams: jest.fn(),
  dismissTo: jest.fn(),
};
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));

/**
 * The window, as a store its readers subscribe to (as React Native's own hook is): its width picks
 * the composition, the stages side by side from 1024, one under another below.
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

interface Listed extends Partial<QueueFilter> {
  readonly routes?: ReturnType<typeof workspaceRoutes>;
  readonly sent?: SentRequest[];
}

async function renderList({ routes, sent, ...filter }: Listed = {}): Promise<void> {
  await renderWithApi(
    <StaffEnquiriesListScreen {...filter} />,
    routedFetch(routes ?? workspaceRoutes(), sent ?? []),
  );
}

async function renderDetail(sent: SentRequest[] = []): Promise<void> {
  const routes = workspaceRoutes(detailFixture({ events: EVENTS }));
  await renderWithApi(
    <StaffEnquiryDetailScreen enquiryId={ENQUIRY_ID} />,
    routedFetch(routes, sent),
  );
  await screen.findByText("Open client account");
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

const stage = (name: string) => within(screen.getByTestId(`enquiry-queue-${name}`));

describe("The queue from 1024 (ARequestQueue)", () => {
  it("has a column for each open stage, its requests under it, and opens none by itself", async () => {
    await renderList();
    expect(await screen.findByTestId("enquiry-queue-board")).toBeOnTheScreen();
    expect(stage("new").getByTestId(`enquiry-card-${ENQUIRY_ID}`)).toBeOnTheScreen();
    expect(stage("with_hotel").getByTestId(`enquiry-card-${SECOND_ENQUIRY_ID}`)).toBeOnTheScreen();
    // A stage with nothing in it keeps its place, and says so.
    expect(stage("proposal").getByText("Nothing here")).toBeOnTheScreen();
    expect(stage("client_decision").getByText("Nothing here")).toBeOnTheScreen();
    expect(mockRouter.replace).not.toHaveBeenCalled();
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it("opens a request on a page of its own, which knows the way back to the same queue", async () => {
    await renderList({ stage: "waiting", assignee: "unassigned" });
    await fireEvent.press(await screen.findByTestId(`enquiry-card-${ENQUIRY_ID}`));
    expect(mockRouter.push).toHaveBeenCalledWith(
      `/enquiries/${ENQUIRY_ID}?stage=waiting&assignee=unassigned`,
    );
  });

  it("fills each card from the queue's own page, asking for no names per card", async () => {
    const sent: SentRequest[] = [];
    await renderList({ sent });
    const card = within(await screen.findByTestId(`enquiry-card-${ENQUIRY_ID}`));
    expect(card.getByText(HOTEL_NAME)).toBeOnTheScreen();
    expect(card.getByText(CLIENT_NAME)).toBeOnTheScreen();
    expect(card.getByText("12 to 14 February 2027, 300 guests")).toBeOnTheScreen();
    expect(card.getByText("Unassigned")).toBeOnTheScreen();
    const other = screen.getByTestId(`enquiry-card-${SECOND_ENQUIRY_ID}`);
    expect(within(other).getByText("Proposal 2, sent")).toBeOnTheScreen();
    expect(other).toHaveAccessibleName(
      /^Rose Fort Palace, Kapoor family, 12 to 14 February 2027, 80 guests, Awaiting hotel/,
    );
    const reads = sent.filter(({ path }) =>
      /^\/(hotels-admin\/hotels|crm\/accounts)\/[^/]+$/.test(path),
    );
    expect(reads).toEqual([]);
  });

  it("reaches the confirmed and the closed ones, which have no column, by their chips", async () => {
    await renderList();
    const filters = within(await screen.findByTestId("enquiry-stage-filter"));
    await fireEvent.press(filters.getByRole("button", { name: /^Confirmed/ }));
    expect(mockRouter.setParams).toHaveBeenLastCalledWith({ stage: "confirmed" });
    await fireEvent.press(filters.getByRole("button", { name: /^Closed/ }));
    expect(mockRouter.setParams).toHaveBeenLastCalledWith({ stage: "closed" });
  });

  it("shows a chosen stage by itself, its chip selected to leave it again", async () => {
    await renderList({ stage: "with_hotel" });
    const filters = within(await screen.findByTestId("enquiry-stage-filter"));
    expect(filters.getByRole("button", { name: /^With the hotel/ })).toBeSelected();
    expect(await screen.findByTestId("enquiry-queue-with_hotel")).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-queue-board")).toBeNull();
    expect(screen.queryByTestId("enquiry-queue-new")).toBeNull();
    await fireEvent.press(filters.getByRole("button", { name: /^All/ }));
    expect(mockRouter.setParams).toHaveBeenLastCalledWith({ stage: undefined });
  });

  it("says how many more a stage holds than are shown, and opens them", async () => {
    const stages = {
      new: 7,
      with_hotel: 1,
      proposal: 0,
      client_decision: 0,
      confirmed: 0,
      closed: 0,
    };
    await renderList({
      routes: {
        ...workspaceRoutes(),
        "GET /consultancy-admin/enquiries/pipeline": () =>
          ok({ stages, unassignedOpen: 7, mineOpen: 0 }),
      },
    });
    await fireEvent.press(await screen.findByTestId("enquiry-queue-more-new"));
    expect(mockRouter.setParams).toHaveBeenCalledWith({ stage: "new" });
    expect(screen.queryByTestId("enquiry-queue-more-with_hotel")).toBeNull();
  });

  it("says when there is nothing, and when it could not load", async () => {
    await renderList({ routes: { ...workspaceRoutes(), [LIST]: () => page([]) } });
    expect(await screen.findByText("No hotel enquiries yet")).toBeOnTheScreen();
    await screen.unmount();
    await renderList({ routes: { ...workspaceRoutes(), [LIST]: () => failure("internal", 500) } });
    expect(await screen.findByText(uiCopy.error.title)).toBeOnTheScreen();
  });

  it("has one stage under another on a phone, only those that hold something", async () => {
    mockWindow.width = 390;
    await renderList();
    expect(await screen.findByTestId("enquiry-queue-new")).toBeOnTheScreen();
    expect(screen.queryByTestId("enquiry-queue-board")).toBeNull();
    expect(screen.queryByTestId("enquiry-queue-proposal")).toBeNull();
    await fireEvent.press(screen.getByText(CLIENT_NAME));
    expect(mockRouter.push).toHaveBeenCalledWith(`/enquiries/${ENQUIRY_ID}`);
  });
});

describe("A request's page (ARequestTeam)", () => {
  it("is a full page at a desk: no queue beside it, its two parts each with their own sections", async () => {
    await renderDetail();
    expect(screen.queryByTestId("enquiry-queue")).toBeNull();
    const pane = screen.getByTestId("enquiry-pane");
    const heading = within(pane).getByTestId("enquiry-heading");
    expect(within(heading).getByText(`${HOTEL_NAME}, 12 to 14 February 2027`)).toBeOnTheScreen();
    expect(within(heading).getByTestId("enquiry-chip")).toBeOnTheScreen();
    expect(within(pane).getByTestId("enquiry-pipeline")).toBeOnTheScreen();
    expect(headings(pane)).toEqual([
      CLIENT_NAME,
      "What’s been said",
      "Write something",
      "Proposal",
      "What they asked for",
      "A new enquiry",
      "Who holds it",
      "The client",
    ]);
    await fireEvent.press(within(pane).getByRole("tab", { name: "Booking" }));
    // Past the sections' loading shapes (which carry the same titles) to the loaded sections.
    expect(
      await within(pane).findByText("No milestone yet. Add them once the hotel holds the dates."),
    ).toBeOnTheScreen();
    expect(headings(pane)).toEqual([
      CLIENT_NAME,
      "Site visits",
      "Booking milestones",
      "Service agreements",
    ]);
  });

  it("keeps the same parts on a phone, its way back going to the queue", async () => {
    mockWindow.width = 390;
    await renderDetail();
    const pane = screen.getByTestId("enquiry-pane");
    expect(within(pane).getByTestId("enquiry-pipeline")).toBeOnTheScreen();
    expect(within(pane).getByTestId("enquiry-chip")).toBeOnTheScreen();
    expect(within(pane).getByTestId("enquiry-next-step")).toBeOnTheScreen();
    expect(within(pane).getByRole("tab", { name: "Booking" })).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Hotel requests"));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/enquiries");
  });
});
