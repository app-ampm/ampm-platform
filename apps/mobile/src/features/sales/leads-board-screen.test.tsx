import type * as ReactModule from "react";
import type { ReactNode } from "react";

import type { LeadView } from "@ampm/core";

import { act, fireEvent, screen, within } from "../../test/render";
import { LeadsListScreen } from "./leads-list-screen";
import { boardStatuses } from "./sales.format";
import {
  LEAD_ID,
  SECOND_LEAD_ID,
  THIRD_LEAD_ID,
  leadFixture,
  leadsFetch,
  ok,
  pipelineFixture,
  pipelineWithClosed,
  renderWithApi,
  routedFetch,
  staffMeFixture,
  type FetchFn,
} from "./sales.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    back: jest.fn(),
    replace: jest.fn(),
    push: mockPush,
    setParams: jest.fn(),
  }),
  // The shared Link renders Expo Router's with `asChild`: the pressable it wraps is what shows.
  Link: ({ children }: { readonly children: ReactNode }) => children,
}));

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that read
 * the width, as React Native's own hook does (a plain mock would let React Compiler skip the re-render).
 * Its width picks the layout: one stage at a time below 768, the board or the list from there.
 */
const mockWindow = { width: 390, listeners: new Set<() => void>() };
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

const TWO_DAYS = 48 * 3_600_000;

/** Whether a chip reads as on: react-native-web's aria-pressed and the native selected state agree. */
const isOn = (testID: string): boolean =>
  screen.getByTestId(testID).props.accessibilityState?.selected === true;

/** The pipeline plus a signed-in `/me` of the given roles, for the funnel-link gate. */
const leadsFetchAs = (
  items: LeadView[],
  roles: ReturnType<typeof staffMeFixture>["roles"],
): FetchFn =>
  routedFetch({
    "/crm/leads": () => ok({ items, nextCursor: null }),
    "/me": () => ok(staffMeFixture(roles)),
  });

async function renderList(fetchImpl: FetchFn): Promise<void> {
  await renderWithApi(<LeadsListScreen />, fetchImpl);
}

beforeEach(() => {
  mockWindow.width = 1280;
  mockPush.mockClear();
});

/** Opens the filters, where the closed leads are asked for. */
const openFilters = async (): Promise<void> => {
  await fireEvent.press(await screen.findByTestId("leads-filters-toggle"));
};

describe("LeadsListScreen from 768 up (Admin-Leads)", () => {
  it("shows a column per stage in pipeline order, Joined last and Closed held back", async () => {
    await renderList(leadsFetch(pipelineWithClosed()));
    expect(await screen.findByTestId("leads-board")).toBeOnTheScreen();
    const columns = screen.getAllByTestId(/^leads-column-/).map((column) => column.props.testID);
    expect(columns).toEqual(boardStatuses(false).map((status) => `leads-column-${status}`));
    expect(columns.at(-1)).toBe("leads-column-converted");
    expect(within(screen.getByTestId("leads-column-new")).getByLabelText("1 lead")).toBeTruthy();
    expect(
      within(screen.getByTestId("leads-column-converted")).getByText("Ananya Sharma"),
    ).toBeOnTheScreen();
    expect(screen.queryByText("Priya Nair")).toBeNull();
    expect(screen.queryByTestId("leads-list")).toBeNull();
  });

  it("shares the board's width between the columns, down to a floor that scrolls", async () => {
    await renderList(leadsFetch(pipelineFixture()));
    const column = await screen.findByTestId("leads-column-new");
    // Equal columns; the floor (128 from 1024) keeps a narrow window scrolling sideways.
    expect(column.props.className).toEqual(expect.stringContaining("flex-1"));
    expect(column.props.className).toEqual(expect.stringContaining("min-w-32"));
    expect(column.props.className).not.toEqual(expect.stringContaining("w-56 "));
    await resizeTo(900);
    expect(screen.getByTestId("leads-column-new").props.className).toEqual(
      expect.stringContaining("min-w-56"),
    );
  });

  it("brings the closed leads back as the last column from the filters", async () => {
    await renderList(leadsFetch(pipelineWithClosed()));
    await openFilters();
    const chip = screen.getByTestId("leads-closed-filter");
    expect(isOn("leads-closed-filter")).toBe(false);
    await fireEvent.press(chip);
    expect(isOn("leads-closed-filter")).toBe(true);
    const columns = screen.getAllByTestId(/^leads-column-/).map((column) => column.props.testID);
    expect(columns.at(-1)).toBe("leads-column-closed");
    expect(
      within(screen.getByTestId("leads-column-closed")).getByText("Priya Nair"),
    ).toBeOnTheScreen();
  });

  it("switches to the list, which hides closed leads until they are asked for", async () => {
    await renderList(leadsFetch(pipelineWithClosed()));
    await openFilters();
    await fireEvent.press(screen.getByLabelText("Show as a list"));
    expect(screen.getByTestId("leads-list")).toBeOnTheScreen();
    expect(screen.queryByTestId("leads-board")).toBeNull();
    expect(screen.getByTestId(`lead-row-${LEAD_ID}`)).toBeOnTheScreen();
    expect(screen.queryByTestId(`lead-row-${THIRD_LEAD_ID}`)).toBeNull();
    await fireEvent.press(screen.getByTestId("leads-closed-filter"));
    expect(screen.getByTestId(`lead-row-${THIRD_LEAD_ID}`)).toBeOnTheScreen();
  });

  it("keeps the view and the closed ones across 1024, and back from a phone", async () => {
    mockWindow.width = 1440;
    await renderList(leadsFetch(pipelineWithClosed()));
    await openFilters();
    await fireEvent.press(screen.getByLabelText("Show as a list"));
    await fireEvent.press(screen.getByTestId("leads-closed-filter"));
    await resizeTo(900);
    expect(screen.getByTestId("leads-list")).toBeOnTheScreen();
    expect(isOn("leads-closed-filter")).toBe(true);
    expect(screen.getByTestId(`lead-row-${THIRD_LEAD_ID}`)).toBeOnTheScreen();
    await resizeTo(390);
    expect(screen.queryByTestId("leads-view")).toBeNull();
    await resizeTo(1440);
    expect(screen.getByTestId("leads-list")).toBeOnTheScreen();
    expect(screen.queryByTestId("leads-board")).toBeNull();
    expect(isOn("leads-closed-filter")).toBe(true);
  });

  it("puts where, when, how many, what is next and the owner on each card", async () => {
    await renderList(leadsFetch(pipelineFixture()));
    const card = within(await screen.findByTestId(`lead-card-${LEAD_ID}`));
    expect(card.getByText("Udaipur or Goa, Dec 2027")).toBeOnTheScreen();
    expect(card.getByText("250 guests")).toBeOnTheScreen();
    expect(card.getByText("Give it to someone")).toBeOnTheScreen();
    expect(card.getByText("Instagram, today")).toBeOnTheScreen();
    expect(card.getByText("No owner")).toBeOnTheScreen();
    const owned = within(screen.getByTestId(`lead-card-${SECOND_LEAD_ID}`));
    expect(owned.getByText("SV")).toBeOnTheScreen();
  });

  it("says who to start with", async () => {
    await renderList(leadsFetch(pipelineFixture()));
    expect(await screen.findByText("1 open lead")).toBeOnTheScreen();
    expect(screen.getByText("Nobody looks after Rohit yet.")).toBeOnTheScreen();
  });

  it("shows three leads of a stage, then the rest when asked", async () => {
    const many = ["Asha", "Bela", "Charu", "Divya", "Esha"].map((name, index) =>
      leadFixture({ id: `018f0000-0000-7000-8000-00000000050${index}`, name }),
    );
    await renderList(leadsFetch(many));
    expect(await screen.findByText("Charu")).toBeOnTheScreen();
    expect(screen.queryByText("Divya")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Show 2 more in New"));
    expect(screen.getByText("Esha")).toBeOnTheScreen();
    expect(screen.queryByTestId("leads-more-new")).toBeNull();
  });

  it("shows only the leads with a call due under Needs a call", async () => {
    const due = leadFixture({
      id: THIRD_LEAD_ID,
      name: "Priya Nair",
      status: "contacted",
      nextFollowUpAt: new Date(Date.now() - TWO_DAYS).toISOString(),
    });
    await renderList(leadsFetch([...pipelineFixture(), due]));
    const chip = await screen.findByTestId("leads-view-call");
    expect(await screen.findByLabelText("Needs a call, 1")).toBeOnTheScreen();
    await fireEvent.press(chip);
    expect(screen.getByTestId(`lead-card-${THIRD_LEAD_ID}`)).toBeOnTheScreen();
    expect(screen.queryByText("Rohit Malhotra")).toBeNull();
  });

  it("says when no call is due", async () => {
    await renderList(leadsFetch(pipelineFixture()));
    await fireEvent.press(await screen.findByTestId("leads-view-call"));
    expect(screen.getByText("No call is due")).toBeOnTheScreen();
  });

  it("opens a lead's detail from its card", async () => {
    await renderList(leadsFetch(pipelineFixture()));
    await fireEvent.press(await screen.findByTestId(`lead-card-${LEAD_ID}`));
    expect(mockPush).toHaveBeenCalledWith({ pathname: "/leads/[id]", params: { id: LEAD_ID } });
  });

  it("shows skeleton columns while the leads load", async () => {
    await renderList(() => new Promise<Response>(() => {}));
    expect(screen.getByTestId("leads-loading")).toBeOnTheScreen();
  });
});

describe("LeadsListScreen's ways out", () => {
  beforeEach(() => {
    mockWindow.width = 1100;
  });

  it("offers how leads turn into weddings to a role that holds the report", async () => {
    await renderList(leadsFetchAs(pipelineFixture(), ["SM"]));
    expect(await screen.findByText("How leads turn into weddings")).toBeOnTheScreen();
  });

  it("hides that report from a role without it, keeping the client accounts", async () => {
    await renderList(leadsFetchAs(pipelineFixture(), ["HT"]));
    await fireEvent.press(await screen.findByTestId("leads-clients-link"));
    expect(mockPush).toHaveBeenCalledWith("/leads/accounts");
    expect(screen.queryByTestId("leads-funnel-link")).toBeNull();
  });
});
