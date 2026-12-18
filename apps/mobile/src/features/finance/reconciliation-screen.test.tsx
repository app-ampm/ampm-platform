import type { MeResponse, ReconciliationItemView, ReconciliationSummary } from "@ampm/core";

import { failure, ok, TEST_API_BASE } from "../../test/api";
import { fireEvent, screen, within } from "../../test/render";
import { staffMeFixture } from "../accounts/accounts.test-utils";
import { ReconciliationScreen } from "./reconciliation-screen";
import { renderWithApi } from "./finance.test-utils";

const mockPush = jest.fn();
const mockNavigate = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    navigate: mockNavigate,
    replace: jest.fn(),
    back: jest.fn(),
  }),
}));

const ITEM_ID = "018f0000-0000-7000-8000-0000000e0001";
const ACCOUNT_ID = "018f0000-0000-7000-8000-0000000e0101";
const SUBSCRIPTION_ID = "018f0000-0000-7000-8000-0000000e0201";

const SUMMARY: ReconciliationSummary = {
  open: { not_in_ampm: 0, differs: 1, not_settled: 0 },
  linesLast30Days: 14,
  matchedLast30Days: 13,
  latestReportDate: "2026-12-17",
  policy: { notSettledAfterDays: 4, lookbackDays: 7 },
};

function differsItem(): ReconciliationItemView {
  return {
    id: ITEM_ID,
    kind: "differs",
    status: "open",
    detectedAt: "2026-12-18T06:00:00.000Z",
    line: {
      id: "018f0000-0000-7000-8000-0000000e0301",
      entityId: "pay_1",
      lineType: "payment",
      orderId: "order_1",
      settlementId: "setl_1",
      amount: { minor: 450000, currency: "INR" },
      fee: { minor: 11800, currency: "INR" },
      tax: null,
      settledAt: null,
      reportDate: "2026-12-17",
    },
    payment: {
      id: "018f0000-0000-7000-8000-0000000e0401",
      accountId: ACCOUNT_ID,
      accountName: "Kapoor wedding",
      amount: { minor: 499900, currency: "INR" },
      status: "succeeded",
      providerRef: "order_1",
      relatedType: "subscription",
      relatedId: SUBSCRIPTION_ID,
      paidAt: "2026-12-15T10:00:00.000Z",
    },
    resolutionNote: null,
    resolvedAt: null,
    resolvedByName: null,
  };
}

/** A fake API holding one open finding, resolving it as the server would. */
function fakeReconciliationApi(roles: MeResponse["roles"]) {
  const server = { items: [differsItem()], resolved: [] as unknown[], runs: 0 };
  const answer = (path: string, query: URLSearchParams, init: RequestInit | undefined) => {
    if (path === "/me") return ok(staffMeFixture(roles));
    if (path === "/crm/reconciliation") return ok(SUMMARY);
    if (path === "/crm/reconciliation/items") {
      const items = server.items.filter((item) => item.status === (query.get("status") ?? "open"));
      return ok({ items, nextCursor: null });
    }
    if (path === "/crm/reconciliation/run" && init?.method === "POST") {
      server.runs += 1;
      return ok({ days: 7, failedDays: 0, newLines: 2, newItems: 0, cleared: 0 });
    }
    if (path === `/crm/reconciliation/items/${ITEM_ID}/resolve` && init?.method === "POST") {
      const body: unknown = JSON.parse(String(init.body));
      server.resolved.push(body);
      server.items = server.items.map((item) => ({ ...item, status: "resolved" as const }));
      return ok(server.items[0]);
    }
    return failure("not_found", 404);
  };
  return {
    server,
    fetch: (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), TEST_API_BASE);
      return Promise.resolve(answer(url.pathname, url.searchParams, init));
    },
  };
}

describe("ReconciliationScreen (TW-80, D-239)", () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockNavigate.mockClear();
  });

  it("shows Finance the open findings and where reconciliation stands", async () => {
    const api = fakeReconciliationApi(["FA"]);
    await renderWithApi(<ReconciliationScreen />, api.fetch);
    expect(await screen.findByText("Kapoor wedding")).toBeOnTheScreen();
    expect(screen.getByTestId("recon-matched")).toHaveTextContent(/^13 of 14 lines matched/);
    expect(
      within(screen.getByTestId(`recon-item-${ITEM_ID}`)).getByText("Differs"),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("recon-run"));
    expect(await screen.findByText("2 new lines, 0 new findings")).toBeOnTheScreen();
    expect(api.server.runs).toBe(1);
  });

  it("resolves a finding with a note, refusing one too short", async () => {
    const api = fakeReconciliationApi(["FA"]);
    await renderWithApi(<ReconciliationScreen />, api.fetch);
    await fireEvent.press(await screen.findByTestId(`recon-item-${ITEM_ID}`));
    await fireEvent.press(screen.getByTestId("recon-resolve"));
    expect(await screen.findByText("Say why in a few words")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("recon-note"), "Discount agreed by Sales");
    await fireEvent.press(screen.getByTestId("recon-resolve"));
    expect(await screen.findByText("Marked resolved")).toBeOnTheScreen();
    expect(api.server.resolved).toEqual([{ note: "Discount agreed by Sales" }]);
    expect(await screen.findByText("Nothing to reconcile")).toBeOnTheScreen();
  });

  it("opens the subscription behind a finding", async () => {
    const api = fakeReconciliationApi(["SA"]);
    await renderWithApi(<ReconciliationScreen />, api.fetch);
    await fireEvent.press(await screen.findByTestId(`recon-item-${ITEM_ID}`));
    await fireEvent.press(screen.getByTestId("recon-open-subscription"));
    expect(mockPush).toHaveBeenCalledWith(`/leads/subscriptions/${SUBSCRIPTION_ID}`);
  });

  it("keeps Sales out, with nothing to run", async () => {
    const api = fakeReconciliationApi(["SM"]);
    await renderWithApi(<ReconciliationScreen />, api.fetch);
    expect(await screen.findByTestId("recon-forbidden")).toBeOnTheScreen();
    expect(screen.queryByTestId("recon-run")).toBeNull();
  });
});
