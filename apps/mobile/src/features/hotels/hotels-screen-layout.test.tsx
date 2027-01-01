import type * as ReactModule from "react";

import { act, fireEvent, screen, within } from "../../test/render";
import type * as PortalTestRouter from "../portal/portal.test-router";
import { HotelsScreen } from "./hotels-screen";
import { FORT, HAVELI, PAVILION, searchApi } from "./hotels-screen.fixtures";
import { pendingFetch, renderWithApi } from "./hotels.test-utils";

jest.mock("expo-router", () =>
  jest
    .requireActual<typeof PortalTestRouter>("../portal/portal.test-router")
    .expoRouterStub({ push: () => {}, dismissTo: () => {} }),
);

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that read
 * the width, as React Native's own hook does, and nothing above them.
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

/** Resizes the window, telling every component that reads it. */
async function resizeTo(width: number) {
  await act(() => {
    mockWindow.width = width;
    mockWindow.listeners.forEach((listener) => listener());
  });
}

/** How many cells each row of the grid with this test id holds. */
const rowsOf = (testID: string) =>
  screen
    .getByTestId(testID)
    .children.map((row) => (typeof row === "string" ? 0 : row.children.length));

beforeEach(() => {
  mockWindow.width = 1440;
});

describe("HotelsScreen's arrangement", () => {
  it.each([
    // A phone opens on the first hotel, with the others two beside each other under it.
    [390, [2]],
    [768, [2, 2]],
    [1440, [4]],
  ])("sets the hotels at %i in as many columns as a card needs", async (width, rows) => {
    mockWindow.width = width;
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION, HAVELI, FORT]).fetch);
    await screen.findByRole("link", { name: /^(View )?The Lake Pavilion/ });
    expect(rowsOf("hotels-grid")).toEqual(rows);
  });

  it("lays the loading shapes four to a row at a desk, as the cards will be", async () => {
    await renderWithApi(<HotelsScreen />, pendingFetch);
    expect(rowsOf("hotels-loading")).toEqual([4]);
  });

  it("puts the search over the first hotel on a phone, and the search bar over a desk's page", async () => {
    mockWindow.width = 390;
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION]).fetch);
    expect(await screen.findByRole("button", { name: "Filters" })).toBeOnTheScreen();
    const first = within(await screen.findByTestId("first-hotel"));
    expect(first.getByRole("header", { name: "The Lake Pavilion" })).toBeOnTheScreen();
    expect(screen.queryByTestId("hotel-search-bar")).toBeNull();
    expect(screen.queryByTestId("hotels-toolbar")).toBeNull();
    await resizeTo(768);
    expect(screen.getByTestId("hotel-search-bar")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Filters" })).toBeNull();
    expect(screen.queryByTestId("first-hotel")).toBeNull();
  });

  it("keeps the page's heading at a desk, where the search bar leads", async () => {
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION]).fetch);
    expect(
      await screen.findByRole("header", { name: "Hotels", includeHiddenElements: true }),
    ).toBeTruthy();
  });
});

describe("HotelsScreen across the breakpoints", () => {
  it.each([
    [390, 1440],
    [1440, 390],
  ])("keeps the picks to compare from %i to %i", async (from, to) => {
    mockWindow.width = from;
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION, HAVELI]).fetch);
    await fireEvent.press(await screen.findByRole("button", { name: "Compare" }));
    await fireEvent.press(await screen.findByTestId(`compare-select-${PAVILION.id}`));
    expect(screen.getByTestId(`compare-select-${PAVILION.id}`)).toBeChecked();

    await resizeTo(to);
    // What stands over the hotels changed; the hotels were not rebuilt: still comparing, pick held.
    expect(screen.queryByTestId("hotels-toolbar") === null).toBe(to < 768);
    expect(screen.getByRole("button", { name: "Stop comparing" })).toBeOnTheScreen();
    expect(screen.getByTestId(`compare-select-${PAVILION.id}`)).toBeChecked();
    expect(screen.getByTestId(`compare-select-${HAVELI.id}`)).not.toBeChecked();
  });

  it("keeps the filters that are on when the window changes", async () => {
    mockWindow.width = 390;
    await renderWithApi(<HotelsScreen />, searchApi([PAVILION]).fetch);
    await fireEvent.press(await screen.findByTestId("hotel-filters-button"));
    await fireEvent.press(await screen.findByTestId("hotel-filter-venue-option-outdoor"));
    await fireEvent.press(screen.getByTestId("hotel-filter-sheet-done"));
    await resizeTo(1440);
    const chips = within(screen.getByLabelText("Search filters"));
    expect(chips.getByRole("button", { name: "Outdoor venue" })).toBeSelected();
  });
});
