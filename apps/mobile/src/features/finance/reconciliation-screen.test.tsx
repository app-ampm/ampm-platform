import type { MeResponse, ReconciliationItemView, ReconciliationSummary } from "@ampm/core";

import { failure, ok, TEST_API_BASE } from "../../test/api";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, within } from "../../test/render";
import { openAt } from "../../test/sized-window";
import type * as SizedWindow from "../../test/sized-window";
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

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.requireActual<typeof SizedWindow>("../../test/sized-window").useSizedWindow,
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
    openAt(1440);
    mockPush.mockClear();
    mockNavigate.mockClear();
  });

  it("shows Finance what needs a look and how much matched", async () => {
    const api = fakeReconciliationApi(["FA"]);
    await renderWithApi(<ReconciliationScreen />, api.fetch);
    expect(await screen.findByText("Kapoor wedding")).toBeOnTheScreen();
    expect(await screen.findByTestId("recon-matched")).toHaveTextContent(
      /^13 of 14 payments matched/,
    );
    const row = screen.getByRole("button", { name: /^Doesn’t match: Kapoor wedding/ });
    expect(within(row).getByText("Doesn’t match")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("recon-run"));
    expect(await screen.findByText("2 new payments read, 0 to look at")).toBeOnTheScreen();
    expect(api.server.runs).toBe(1);
  });

  it("marks one as sorted with a note, refusing one too short", async () => {
    const api = fakeReconciliationApi(["FA"]);
    await renderWithApi(<ReconciliationScreen />, api.fetch);
    await fireEvent.press(await screen.findByTestId(`recon-item-${ITEM_ID}`));
    await fireEvent.press(screen.getByTestId("recon-resolve"));
    expect(await screen.findByText("Say why in a few words")).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByTestId("recon-note"), "Discount agreed by Sales");
    await fireEvent.press(screen.getByTestId("recon-resolve"));
    expect(await screen.findByText("Marked as sorted")).toBeOnTheScreen();
    expect(api.server.resolved).toEqual([{ note: "Discount agreed by Sales" }]);
    expect(await screen.findByText("Everything matches")).toBeOnTheScreen();
  });

  it("opens the plan behind one", async () => {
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

describe("the bank check in the team's new look (D-363)", () => {
  const show = async (width: number, roles: MeResponse["roles"] = ["FA"]) => {
    openAt(width);
    const api = fakeReconciliationApi(roles);
    await renderWithApi(
      <InNewLook me={staffMeFixture(roles)}>
        <ReconciliationScreen />
      </InNewLook>,
      api.fetch,
    );
    return api;
  };

  it("puts both amounts beside each other at a desk, and a row opens the sheet that sorts it", async () => {
    await show(1440);
    const table = within(await screen.findByTestId("recon-table"));
    expect(table.getByText("₹4,500")).toBeOnTheScreen();
    expect(table.getByText("₹4,999, paid")).toBeOnTheScreen();
    expect(screen.getByText("Only the team sees this")).toBeOnTheScreen();
    const wrong = within(await screen.findByTestId("recon-open-differs"));
    expect(wrong.getByText("1")).toBeOnTheScreen();
    await fireEvent.press(table.getByRole("button", { name: /^Doesn’t match: Kapoor wedding/ }));
    expect(await screen.findByTestId("recon-note")).toBeOnTheScreen();
  });

  it("gives a phone short rows, the picks in one row and the check beside the title", async () => {
    const api = await show(390);
    await fireEvent.press(await screen.findByTestId(`recon-item-${ITEM_ID}`));
    expect(await screen.findByTestId("recon-note")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "Check now" }));
    expect(await screen.findByText("2 new payments read, 0 to look at")).toBeOnTheScreen();
    expect(api.server.runs).toBe(1);
  });

  it("shows what is sorted by the pick", async () => {
    await show(390);
    await screen.findByTestId(`recon-item-${ITEM_ID}`);
    await fireEvent.press(screen.getByTestId("recon-status"));
    await fireEvent.press(await screen.findByText("Sorted"));
    expect(await screen.findByText("Nothing sorted yet")).toBeOnTheScreen();
  });

  it("keeps Sales out, with nothing to run", async () => {
    await show(390, ["SM"]);
    expect(await screen.findByTestId("recon-forbidden")).toBeOnTheScreen();
    expect(screen.queryByTestId("recon-run")).toBeNull();
  });
});
