import type * as ReactModule from "react";

import { act, fireEvent, screen, within } from "../../test/render";
import { AuditLogScreen } from "./audit-log-screen";
import { auditEventFixture, ok, renderWithApi, type FetchFn } from "./admin.test-utils";

jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: jest.fn() }),
}));

jest.mock("./download-csv", () => ({ downloadCsv: jest.fn(() => true) }));

/**
 * The window, as a store its readers subscribe to: a resize re-renders exactly the components that read
 * the width, as React Native's own hook does (a plain width mock would let the React Compiler skip the
 * re-render and pass falsely).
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

const SNAPSHOT = { generatedAt: "2026-11-05T18:02:00.000Z", truncated: false, filters: {} };

/** The log, and its export; every requested URL is kept. */
function logFetch(urls: string[]): FetchFn {
  return (input) => {
    const url = String(input);
    urls.push(url);
    if (url.includes("/admin/audit-events/export")) {
      return Promise.resolve(ok({ ...SNAPSHOT, rowCount: 1, rows: [auditEventFixture()] }));
    }
    return Promise.resolve(ok({ items: [auditEventFixture()], nextCursor: null }));
  };
}

async function renderLog(urls: string[] = []): Promise<void> {
  await renderWithApi(<AuditLogScreen />, logFetch(urls));
  await screen.findByText("Changed a colleague’s account");
}

beforeEach(() => {
  mockWindow.width = 1440;
});

describe("AuditLogScreen from 768", () => {
  it("sets the history as a table: when, who, what they did, what changed", async () => {
    await renderLog();
    const table = within(screen.getByTestId("audit-table"));
    for (const header of ["When", "Who", "What they did", "What changed"]) {
      expect(table.getByText(header)).toBeOnTheScreen();
    }
  });

  it("puts who and when at the end of the row of views, and Download in the header", async () => {
    await renderLog();
    const row = screen.getByTestId("audit-filters");
    expect(row.props.className).toContain("xl:flex-row");
    expect(within(row).getByTestId("audit-action")).toBeOnTheScreen();
    expect(within(row).getByTestId("audit-person")).toBeOnTheScreen();
    expect(within(row).getByTestId("audit-range")).toBeOnTheScreen();
    expect(within(row).queryByTestId("audit-export")).toBeNull();
    expect(screen.getAllByTestId("audit-export")).toHaveLength(1);
  });
});

describe("AuditLogScreen across 768", () => {
  it("keeps the chosen view when the window widens, and downloads with it", async () => {
    mockWindow.width = 390;
    const urls: string[] = [];
    await renderLog(urls);
    await fireEvent.press(screen.getByTestId("audit-action-option-delete"));
    await resizeTo(1440);
    expect(screen.getByTestId("audit-action-option-delete")).toBeSelected();
    await fireEvent.press(screen.getByTestId("audit-export"));
    expect(await screen.findByText("Downloaded 1 row")).toBeOnTheScreen();
    expect(urls.find((url) => url.includes("/admin/audit-events/export"))).toContain(
      "action=delete",
    );
  });
});
