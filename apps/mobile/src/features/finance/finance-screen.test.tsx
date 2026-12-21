import type * as ReactModule from "react";

import { setToday } from "../../test/clock";
import { act, fireEvent, screen, waitFor, within } from "../../test/render";
import { FinanceScreen } from "./finance-screen";
import { fakeFinanceApi, MEERA_ID, NISHA_ID, renderWithApi } from "./finance.test-utils";

/**
 * The window, as a store its readers subscribe to, so a resize re-renders what reads the width (a
 * plain width mock would let the React Compiler skip the re-render and pass falsely).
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

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: (href: string) => mockPush(href) }),
}));

async function resizeTo(width: number): Promise<void> {
  await act(() => {
    mockWindow.width = width;
    mockWindow.listeners.forEach((listener) => listener());
  });
}

const row = (name: RegExp) => screen.getByRole("button", { name });
const stackedPlans = () =>
  within(screen.getByTestId("finance-subscriptions")).queryByTestId("data-table-stacked");
const reportAsks = (asked: readonly string[]) =>
  asked.filter((path) => path.startsWith("/crm/reports/subscriptions"));

describe("FinanceScreen (Admin-Payments, TW-80, D-128)", () => {
  beforeEach(() => {
    mockWindow.width = 1440;
    setToday("2026-11-16T06:00:00.000Z");
  });

  it("gives Finance what is not paid yet, then what has come in, the oldest picked to record", async () => {
    const api = fakeFinanceApi({ roles: ["FA"] });
    await renderWithApi(<FinanceScreen />, api.fetch);
    expect(await screen.findByText("Prasad & Partner")).toBeOnTheScreen();
    expect(screen.getByText("Nisha & Arjun")).toBeOnTheScreen();
    expect(row(/^Prasad & Partner/)).toBeSelected();
    expect(row(/^Nisha & Arjun/)).not.toBeSelected();
    expect(reportAsks(api.asked)[0]).toContain("status=pending_payment");
    const payments = await screen.findByTestId("finance-payments");
    expect(await within(payments).findByText("Meera & Dev")).toBeOnTheScreen();
    expect(within(payments).getByText("Ref UTR-9001")).toBeOnTheScreen();
    expect(
      within(screen.getByTestId("finance-header")).getByText("Record a payment"),
    ).toBeOnTheScreen();
  });

  it("records against the picked plan, naming it, and both tables refresh", async () => {
    const api = fakeFinanceApi({ roles: ["FA"] });
    await renderWithApi(<FinanceScreen />, api.fetch);
    await fireEvent.press(await screen.findByRole("button", { name: /^Nisha & Arjun/ }));
    expect(row(/^Nisha & Arjun/)).toBeSelected();
    await fireEvent.press(screen.getByTestId("finance-record-payment"));
    expect(await screen.findByTestId("record-payment-subject")).toHaveTextContent(
      "Nisha & Arjun, Hotel Discovery, ₹50,000",
    );
    await fireEvent.changeText(screen.getByTestId("payment-reference"), "NEFT-0002");
    await fireEvent.press(screen.getByTestId("record-payment-submit"));
    expect(await screen.findByText("Payment recorded")).toBeOnTheScreen();
    expect(api.recorded).toEqual([
      { subscriptionId: NISHA_ID, body: expect.objectContaining({ reference: "NEFT-0002" }) },
    ]);
    // The report and the ledger are asked again: Nisha leaves the first table and heads the second.
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /^Nisha & Arjun/ })).toBeNull(),
    );
    const payments = screen.getByTestId("finance-payments");
    expect(await within(payments).findByText("Nisha & Arjun")).toBeOnTheScreen();
  });

  it("shows Sales the report without the ledger, and lets Sales record (D-125)", async () => {
    const api = fakeFinanceApi({ roles: ["SM"] });
    await renderWithApi(<FinanceScreen />, api.fetch);
    expect(await screen.findByText("Prasad & Partner")).toBeOnTheScreen();
    expect(screen.queryByTestId("finance-payments")).toBeNull();
    expect(api.asked.some((path) => path.startsWith("/crm/payments"))).toBe(false);
    expect(screen.getByTestId("finance-record-payment")).toBeOnTheScreen();
  });

  it("lists the open plans with when they end, and nothing to record", async () => {
    const api = fakeFinanceApi({ roles: ["FA"] });
    await renderWithApi(<FinanceScreen />, api.fetch);
    await screen.findByText("Prasad & Partner");
    await fireEvent.press(screen.getByTestId("finance-tab-active"));
    // Meera & Dev is among the payments too, so read her row in the table itself.
    const plans = within(screen.getByTestId("finance-subscriptions"));
    expect(await plans.findByText("Meera & Dev")).toBeOnTheScreen();
    expect(plans.getByText("15 Dec")).toBeOnTheScreen();
    expect(reportAsks(api.asked).at(-1)).toContain("status=active");
    expect(screen.queryByTestId("finance-record-payment")).toBeNull();
    // Its row opens the plan, where Finance can pause it (D-275).
    await fireEvent.press(plans.getByRole("button", { name: /^Meera & Dev/ }));
    expect(mockPush).toHaveBeenCalledWith(`/leads/subscriptions/${MEERA_ID}`);
  });

  it("says when everyone has paid, with nothing for Record a payment to act on", async () => {
    const api = fakeFinanceApi({ roles: ["FA"], awaiting: [] });
    await renderWithApi(<FinanceScreen />, api.fetch);
    expect(await screen.findByText("Everyone has paid")).toBeOnTheScreen();
    expect(screen.getByTestId("finance-record-payment")).toBeDisabled();
  });

  it("D-164: runs the report for a custom role granted it, with no system role, and offers no more", async () => {
    const api = fakeFinanceApi({
      roles: [],
      customCapabilities: ["reports.subscription_status_payment_history.read:all"],
    });
    await renderWithApi(<FinanceScreen />, api.fetch);
    expect(await screen.findByText("Prasad & Partner")).toBeOnTheScreen();
    expect(screen.queryByTestId("finance-forbidden")).toBeNull();
    // Neither the ledger nor recording was granted, so neither is offered.
    expect(screen.queryByTestId("finance-payments")).toBeNull();
    expect(screen.queryByTestId("finance-record-payment")).toBeNull();
  });

  it("tells the hotel team the area is not theirs and never runs the report", async () => {
    const api = fakeFinanceApi({ roles: ["HT"] });
    await renderWithApi(<FinanceScreen />, api.fetch);
    expect(await screen.findByTestId("finance-forbidden")).toBeOnTheScreen();
    expect(reportAsks(api.asked)).toEqual([]);
    expect(screen.queryByTestId("finance-record-payment")).toBeNull();
  });

  it("stacks the rows on a phone, and keeps the pick when the window widens", async () => {
    mockWindow.width = 390;
    const api = fakeFinanceApi({ roles: ["SA"] });
    await renderWithApi(<FinanceScreen />, api.fetch);
    await fireEvent.press(await screen.findByRole("button", { name: /^Nisha & Arjun/ }));
    expect(stackedPlans()).toBeOnTheScreen();
    await resizeTo(1440);
    expect(stackedPlans()).toBeNull();
    expect(row(/^Nisha & Arjun/)).toBeSelected();
    expect(row(/^Prasad & Partner/)).not.toBeSelected();
    await fireEvent.press(screen.getByTestId("finance-record-payment"));
    expect(await screen.findByTestId("record-payment-subject")).toHaveTextContent(/^Nisha & Arjun/);
  });
});
