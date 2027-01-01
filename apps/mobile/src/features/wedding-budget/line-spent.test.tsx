import type { BudgetLineFinanceView, CostEntry, MeResponse } from "@ampm/core";

import { ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, within } from "../../test/render";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { BudgetLineScreen } from "./budget-line-screen";
import { BUDGET, budgetApi, HALL, rupees, withCost } from "./wedding-budget.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: 1440, height: 900, scale: 2, fontScale: 1 }),
}));

const id = (last: string): string => `018f0000-0000-7000-8000-0000000c${last.padStart(4, "0")}`;

const FIRST: CostEntry = {
  id: id("1"),
  description: "First payment to hold the rooms",
  amount: rupees(100_000),
  incurredAt: "2026-11-02",
  invoiceNumber: null,
  by: "Farah Finance",
  updatedAt: "2026-11-02T06:30:00.000Z",
};
const AT = `${BUDGET}/lines/${HALL.id}`;
const ENTRIES = `${AT}/cost-entries`;
const ENTRY = `${ENTRIES}/${FIRST.id}`;

interface Answers {
  readonly items?: readonly CostEntry[];
  readonly costs?: Partial<BudgetLineFinanceView>;
}

/** The API of the hall's page, with these costs written down on it; each write answers with all of them. */
function spentApi(me: MeResponse, { items = [FIRST], costs = {} }: Answers = {}) {
  const total = rupees(items.reduce((sum, { amount }) => sum + amount.minor / 100, 0));
  return budgetApi(me, {
    routes: {
      [`${AT}/costs`]: () => ok({ ...withCost(HALL), ...costs }),
      [ENTRIES]: () => ok({ items, total }),
      [ENTRY]: () => ok({ items, total }),
    },
  });
}

const page = <BudgetLineScreen projectId={WEDDING_ID} lineId={HALL.id} />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const inside = async (testID: string) => within(await screen.findByTestId(testID));

beforeEach(() => {
  setToday(TODAY);
  mockPush.mockClear();
});

describe("what was spent on a line (TW-37, D-324)", () => {
  it("lists each cost and what they come to, as the team's alone", async () => {
    await renderWithApi(page, spentApi(weddingsMe(["FA"])).fetch);
    const internal = await inside("budget-line-internal");
    expect(internal.getByText("Cost and margin. The family never sees this")).toBeOnTheScreen();
    expect(await internal.findByTestId("budget-line-spent")).toBeOnTheScreen();
    const total = await inside("budget-line-spent-total");
    expect(total.getByText("₹1,00,000")).toBeOnTheScreen();
    expect(await total.findByText("Of ₹8,20,000 expected.")).toBeOnTheScreen();
    const first = await inside(`spent-${FIRST.id}`);
    expect(first.getByText("2 November 2026, by Farah Finance")).toBeOnTheScreen();
  });

  it("says by how much it has gone past what was expected", async () => {
    const items = [FIRST, { ...FIRST, id: id("2"), amount: rupees(800_000) }];
    await renderWithApi(page, spentApi(weddingsMe(["FA"]), { items }).fetch);
    const total = await inside("budget-line-spent-total");
    expect(await total.findByText("₹80,000 more than the ₹8,20,000 expected.")).toBeOnTheScreen();
  });

  it("leaves one that came with an invoice to that invoice", async () => {
    const billed = { ...FIRST, id: id("3"), invoiceNumber: "RN-7" };
    await renderWithApi(page, spentApi(weddingsMe(["FA"]), { items: [FIRST, billed] }).fetch);
    const row = await inside(`spent-${billed.id}`);
    expect(row.getByText(/on invoice RN-7/)).toBeOnTheScreen();
    expect(row.queryByRole("button")).toBeNull();
    expect((await inside(`spent-${FIRST.id}`)).getAllByRole("button")).toHaveLength(2);
  });

  it.each<[string, MeResponse, readonly string[]]>([
    ["the Super Admin", weddingsMe(["SA"]), ["add", "change", "remove"]],
    ["Finance", weddingsMe(["FA"]), ["add", "change", "remove"]],
    ["the Project Manager", priyasMe(), ["add"]],
    ["the hotel team", weddingsMe(["HT"]), ["add"]],
  ])("lets %s do what §5.7 says", async (_, me, may) => {
    await renderWithApi(page, spentApi(me).fetch);
    await screen.findByTestId(`spent-${FIRST.id}`);
    const buttons = {
      add: "spent-add",
      change: `spent-${FIRST.id}-change`,
      remove: `spent-${FIRST.id}-remove`,
    };
    const there = Object.entries(buttons).filter(([, testID]) => screen.queryByTestId(testID));
    expect(there.map(([name]) => name)).toEqual(may);
  });

  it("is not there, nor asked for, for someone who may not know what a line costs", async () => {
    const api = spentApi(weddingsMe(["CD"]));
    await renderWithApi(page, api.fetch);
    await screen.findByTestId("budget-line-facts");
    expect(screen.queryByTestId("budget-line-spent")).toBeNull();
    expect(api.sent.some(({ path }) => path === ENTRIES)).toBe(false);
  });
});

describe("writing costs down", () => {
  it("needs what it was for and how much, and is of today unless told otherwise", async () => {
    const api = spentApi(weddingsMe(["HT"]), { items: [] });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByText(/^Nothing yet\. Each cost is written down/)).toBeOnTheScreen();
    await press("spent-add");
    await press("spent-save");
    expect(await screen.findByText("Say what it was for")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("spent-description", "First payment to hold the rooms");
    await type("spent-amount", "100000");
    await press("spent-save");
    expect(await screen.findByText("The cost is written down")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: ENTRIES,
        body: { description: FIRST.description, amount: FIRST.amount, incurredAt: "2026-11-06" },
      }),
    ]);
  });

  it("puts one right, sending only what changed", async () => {
    const api = spentApi(weddingsMe(["FA"]));
    await renderWithApi(page, api.fetch);
    await press(`spent-${FIRST.id}-change`);
    await type("spent-amount", "110000");
    await press("spent-save");
    expect(await screen.findByText("The cost is put right")).toBeOnTheScreen();
    expect(written(api)).toHaveLength(1);
    expect(written(api)[0]).toMatchObject({ method: "PATCH", path: ENTRY });
    expect(written(api)[0]?.body).toEqual({ amount: rupees(110_000) });
  });

  it("asks before one is taken off", async () => {
    const api = spentApi(weddingsMe(["FA"]));
    await renderWithApi(page, api.fetch);
    await press(`spent-${FIRST.id}-remove`);
    const sheet = await inside("spent-remove");
    expect(sheet.getByText(/^First payment to hold the rooms, ₹1,00,000\./)).toBeOnTheScreen();
    await fireEvent.press(sheet.getByRole("button", { name: "Take it off" }));
    expect(await screen.findByText("The cost is taken off")).toBeOnTheScreen();
    expect(written(api)).toHaveLength(1);
    expect(written(api)[0]).toMatchObject({ method: "DELETE", path: ENTRY });
  });
});

describe("the contract that pays for a line", () => {
  const contract = { id: id("91"), supplierName: "Raj Niwas Palace", status: "signed" } as const;

  it("is named with where it stands, and opened from here", async () => {
    await renderWithApi(page, spentApi(weddingsMe(["HT"]), { costs: { contract } }).fetch);
    const on = await inside("fact-contract");
    expect(on.getByText("Raj Niwas Palace")).toBeOnTheScreen();
    expect(on.getByText("Signed")).toBeOnTheScreen();
    await press("budget-line-contract-open");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/contracts/[contractId]",
      params: { projectId: WEDDING_ID, contractId: contract.id },
    });
  });

  it("is not mentioned while there is none", async () => {
    await renderWithApi(page, spentApi(weddingsMe(["HT"])).fetch);
    await screen.findByTestId("budget-line-spent");
    expect(screen.queryByTestId("fact-contract")).toBeNull();
  });
});
