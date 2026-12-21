import type * as ReactModule from "react";

import { uiCopy } from "@ampm/ui";

import { act, fireEvent, screen } from "../../test/render";
import { HAVELI, PAVILION, searchApi } from "./hotels-screen.fixtures";
import { HOTEL_ID, renderWithApi, savedFixture } from "./hotels.test-utils";
import { SavedHotelsScreen } from "./saved-hotels-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn(), dismissTo: jest.fn() }),
}));

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that read
 * the width, as React Native's own hook does, and nothing above them (a rerender from the top would not
 * reach them under the React Compiler, and the layout would never switch).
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

const SAVED = [
  savedFixture(PAVILION, "018f0000-0000-7000-8000-0000000000a1"),
  savedFixture(HAVELI, "018f0000-0000-7000-8000-0000000000a2"),
];
const show = () => renderWithApi(<SavedHotelsScreen />, searchApi([], { saved: SAVED }).fetch);

/** How many cards each row of the grid holds. */
const rows = () =>
  screen
    .getByTestId("saved-grid")
    .children.map((row) => (typeof row === "string" ? 0 : row.children.length));

beforeEach(() => {
  mockWindow.width = 1440;
});

describe("SavedHotelsScreen's arrangement", () => {
  it.each([
    [390, [1, 1]],
    [768, [1, 1]],
    [1440, [2]],
  ])("sets the cards at %i as the search does", async (width, expected) => {
    mockWindow.width = width;
    await show();
    await screen.findByTestId("saved-grid");
    expect(rows()).toEqual(expected);
  });

  it("has the hotel pages' tabs at a desk and the round back button on a phone", async () => {
    await show();
    expect(await screen.findByTestId("discovery-tabs")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: uiCopy.screenHeader.back })).toBeNull();
    await resizeTo(390);
    expect(screen.queryByTestId("discovery-tabs")).toBeNull();
    expect(screen.getByRole("button", { name: uiCopy.screenHeader.back })).toBeOnTheScreen();
  });
});

describe("SavedHotelsScreen across 1024", () => {
  it.each([
    [390, 1440],
    [1440, 768],
  ])("keeps an open note sheet and its draft from %i to %i", async (from, to) => {
    mockWindow.width = from;
    await show();
    await fireEvent.press(
      await screen.findByRole("button", { name: "Add a note for The Lake Pavilion" }),
    );
    await fireEvent.changeText(await screen.findByLabelText("Your note"), "Great lawn");

    await resizeTo(to);
    // The cards really moved, yet the sheet and its draft held.
    expect(rows()).toEqual(to < 1024 ? [1, 1] : [2]);
    expect(screen.getByLabelText("Your note")).toHaveDisplayValue("Great lawn");
    expect(screen.getByText("Your note on The Lake Pavilion")).toBeOnTheScreen();
  });

  it.each([
    [390, 1440],
    [1440, 390],
  ])("keeps the picks to compare from %i to %i", async (from, to) => {
    mockWindow.width = from;
    await show();
    await fireEvent.press(await screen.findByRole("button", { name: "Compare" }));
    await fireEvent.press(screen.getByTestId(`compare-select-${HOTEL_ID}`));

    await resizeTo(to);
    expect(rows()).toEqual(to < 1024 ? [1, 1] : [2]);
    expect(screen.getByRole("button", { name: "Cancel" })).toBeOnTheScreen();
    expect(screen.getByTestId(`compare-select-${HOTEL_ID}`)).toBeChecked();
    expect(screen.getByTestId(`compare-select-${HAVELI.id}`)).not.toBeChecked();
    expect(screen.getByText("1 selected")).toBeOnTheScreen();
  });
});
