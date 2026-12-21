import type * as ReactModule from "react";

import type { HotelImportResult } from "@ampm/core";

import { act, fireEvent, screen } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { HotelImportScreen } from "./hotel-import-screen";
import { HotelsListScreen } from "./hotels-list-screen";
import { pickCsvFile } from "./pick-csv-file";
import {
  destinationListItemFixture,
  hotelStaffViewFixture,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "./hotels-admin.test-utils";

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter }));
jest.mock("./pick-csv-file", () => ({ pickCsvFile: jest.fn() }));

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that read
 * the width, as React Native's own hook does (a plain width mock lets React Compiler skip the render).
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

const hotelsFetch: FetchFn = routedFetch({
  "/hotels-admin/hotels": () =>
    ok({
      items: [
        hotelStaffViewFixture({ lastVerifiedAt: "2026-11-02T06:30:00.000Z", publicShowcase: true }),
      ],
      nextCursor: null,
    }),
  "/hotels-admin/destinations": () => ok({ items: [destinationListItemFixture()] }),
});

const RESULT: HotelImportResult = {
  importJobId: "018f0000-0000-7000-8000-00000000f001",
  kind: "hotels",
  dryRun: true,
  applied: false,
  totalRows: 1,
  created: 0,
  updated: 0,
  unchanged: 1,
  destinationsCreated: 0,
  mediaRegistered: 0,
  rejected: [],
  rows: [
    {
      line: 2,
      slug: "synthetic-lake-hotel",
      name: "Synthetic Lake Hotel",
      outcome: "unchanged",
      changedFields: [],
    },
  ],
};
const importFetch: FetchFn = routedFetch({
  "/me": () => ok(staffMeFixture(["HT"])),
  "/hotels-admin/imports/hotels": () => ok(RESULT),
});
const CSV = "destinationSlug,name\nudaipur,Synthetic Lake Hotel";

beforeEach(() => {
  jest.clearAllMocks();
  mockWindow.width = 1440;
});

describe("HotelsListScreen across widths (Admin-Hotels)", () => {
  it("shows the table's columns from 768, and rows on a phone", async () => {
    await renderWithApi(<HotelsListScreen />, hotelsFetch);
    expect(await screen.findByText("Last checked")).toBeOnTheScreen();
    expect(screen.getByText("2 Nov 2026")).toBeOnTheScreen();
    expect(screen.getByText("On website")).toBeOnTheScreen();
    expect(screen.getByText("Shown")).toBeOnTheScreen();
    await resizeTo(390);
    expect(screen.queryByText("Last checked")).toBeNull();
    expect(screen.queryByText("On website")).toBeNull();
    expect(screen.getByLabelText(/The Lakeside Palace, active/)).toBeOnTheScreen();
  });

  it("has Import in the header on a desktop, and in More below it", async () => {
    await renderWithApi(<HotelsListScreen />, hotelsFetch);
    expect(await screen.findByTestId("hotel-import-link")).toBeOnTheScreen();
    await resizeTo(390);
    expect(screen.queryByTestId("hotel-import-link")).toBeNull();
    await fireEvent.press(screen.getByTestId("hotels-more"));
    await fireEvent.press(await screen.findByTestId("hotel-import-link"));
    expect(mockRouter.push).toHaveBeenCalledWith("/hotels-admin/import");
  });

  it("keeps a new hotel being typed when the window crosses 1024, both ways", async () => {
    mockWindow.width = 390;
    await renderWithApi(<HotelsListScreen />, hotelsFetch);
    await fireEvent.press(await screen.findByTestId("hotel-new"));
    await fireEvent.changeText(await screen.findByTestId("hotel-brand"), "Synthetic Hotels");
    await resizeTo(1440);
    expect(await screen.findByText("Last checked")).toBeOnTheScreen();
    expect(screen.getByTestId("hotel-brand")).toHaveDisplayValue("Synthetic Hotels");
    await resizeTo(390);
    expect(screen.getByTestId("hotel-brand")).toHaveDisplayValue("Synthetic Hotels");
  });
});

describe("HotelImportScreen across 1024", () => {
  it("keeps a chosen CSV and its file name when the window crosses 1024", async () => {
    mockWindow.width = 390;
    jest.mocked(pickCsvFile).mockResolvedValue({ content: CSV, name: "hotels.csv" });
    await renderWithApi(<HotelImportScreen />, importFetch);
    await screen.findByTestId("hotel-import-main");
    expect(screen.getByTestId("hotel-import-columns")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("hotel-import-choose"));
    expect(await screen.findByText("hotels.csv")).toBeOnTheScreen();
    await resizeTo(1440);
    expect(screen.getByTestId("hotel-import-content")).toHaveDisplayValue(CSV);
    expect(screen.getByText("hotels.csv")).toBeOnTheScreen();
    await resizeTo(390);
    expect(screen.getByTestId("hotel-import-content")).toHaveDisplayValue(CSV);
    expect(screen.getByText("hotels.csv")).toBeOnTheScreen();
  });

  it("has a taller box on a desktop, and keeps the check's result across 1024", async () => {
    await renderWithApi(<HotelImportScreen />, importFetch);
    expect((await screen.findByTestId("hotel-import-content")).props.numberOfLines).toBe(14);
    await resizeTo(390);
    expect(screen.getByTestId("hotel-import-content").props.numberOfLines).toBeUndefined();
    await fireEvent.changeText(screen.getByTestId("hotel-import-content"), CSV);
    await fireEvent.press(screen.getByTestId("hotel-import-validate"));
    expect(await screen.findByTestId("hotel-import-result")).toBeOnTheScreen();
    await resizeTo(1440);
    expect(screen.getByTestId("hotel-import-result")).toBeOnTheScreen();
  });
});
