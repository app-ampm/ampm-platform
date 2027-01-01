import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { onBothWeddings } from "../tasks/tasks.test-utils";
import { WeddingScreen } from "../weddings/wedding-screen";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingFixture,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import {
  BAND,
  BUDGET,
  budgetApi,
  budgetOf,
  costsOf,
  DECOR,
  FLOWERS,
  FRAMES_PRICE,
  HALL,
  LIGHTS,
  PHOTOS,
  PROPOSAL,
  ROOMS,
  rupees,
} from "./wedding-budget.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingScreen projectId={WEDDING_ID} section="budget" />;
const overview = <WeddingScreen projectId={WEDDING_ID} section="overview" />;
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const inside = async (testID: string) => within(await screen.findByTestId(testID));
const hasNone = (...testIDs: readonly string[]) => {
  for (const testID of testIDs) expect(screen.queryByTestId(testID)).toBeNull();
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the budget of a wedding (TW-36, D-323)", () => {
  it.each([1440, 390])(
    "shows the lines, their sums and AMPM's costs, at %i wide",
    async (width) => {
      mockWindow.width = width;
      await renderWithApi(page, budgetApi(priyasMe()).fetch);
      const approved = await inside("budget-approved");
      expect(approved.getByText("₹10,00,000")).toBeOnTheScreen();
      expect(approved.getByText("61% of ₹16,50,000 planned")).toBeOnTheScreen();
      expect((await inside("budget-waiting")).getByText("1 line to say yes to")).toBeOnTheScreen();
      const margin = await inside("budget-margin");
      expect(margin.getByText("Margin")).toBeOnTheScreen();
      expect(margin.getByText("18%")).toBeOnTheScreen();
      expect(margin.getByText("₹1,80,000, on ₹8,20,000 of cost")).toBeOnTheScreen();
      expect(await screen.findByTestId(`budget-line-${FLOWERS.id}`)).toBeOnTheScreen();
      // As AMPM's own: under its heading with the lock in the table, said in words on a phone.
      const cost = width === 390 ? "Our cost ₹8,20,000, 18% margin" : "₹8,20,000";
      expect(screen.getAllByText(cost).length).toBeGreaterThan(0);
    },
  );

  it.each([
    [1440, true, true],
    [1024, false, true],
    [820, false, false],
  ])(
    "has columns for what was spent and for the margin only where there is room: at %i, %s and %s",
    async (width, isThere, hasMargin) => {
      mockWindow.width = width;
      await renderWithApi(page, budgetApi(weddingsMe(["FA"])).fetch);
      expect((await inside("budget-margin")).getByText("₹1,00,000 spent so far")).toBeOnTheScreen();
      const table = await inside("budget-table");
      expect(table.queryByText("Spent") !== null).toBe(isThere);
      expect(table.queryByText("Margin") !== null).toBe(hasMargin);
      expect(table.getByText("Our cost")).toBeOnTheScreen();
    },
  );

  it("opens a line, folds a category, and sorts by function", async () => {
    await renderWithApi(page, budgetApi(weddingsMe(["SA"])).fetch);
    await fireEvent.press(await screen.findByRole("link", { name: /^Rooms and the hall, / }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/budget/[lineId]",
      params: { projectId: WEDDING_ID, lineId: HALL.id },
    });
    await fireEvent.press(screen.getByRole("button", { name: /^Décor, 2 lines, .*open$/ }));
    await waitFor(() => hasNone(`budget-line-${FLOWERS.id}`));
    const by = await inside("budget-by");
    await fireEvent.press(by.getByText("By function"));
    expect(await screen.findByText("The whole wedding")).toBeOnTheScreen();
  });

  it("counts what waits for the family at the price they were asked (D-332)", async () => {
    const lines = [{ ...PHOTOS, estimate: rupees(300_000), vendorsAsked: [FRAMES_PRICE] }];
    await renderWithApi(page, budgetApi(priyasMe(), { lines }).fetch);
    const waiting = await inside("budget-waiting");
    expect(waiting.getByText("₹3,60,000")).toBeOnTheScreen();
    const approved = await inside("budget-approved");
    expect(approved.getByText("0% of ₹3,00,000 planned")).toBeOnTheScreen();
  });

  it("narrows the lines to those that need something", async () => {
    await renderWithApi(page, budgetApi(weddingsMe(["SA"])).fetch);
    await press("budget-view-waiting");
    expect(await screen.findByTestId(`budget-line-${BAND.id}`)).toBeOnTheScreen();
    hasNone(`budget-line-${FLOWERS.id}`, `budget-line-${HALL.id}`);
  });

  it("starts with adding a line, for those who may", async () => {
    await renderWithApi(page, budgetApi(priyasMe(), { lines: [] }).fetch);
    const none = await inside("budget-none");
    expect(none.getByText("No budget yet")).toBeOnTheScreen();
    expect(none.getByRole("button", { name: "Add a line" })).toBeOnTheScreen();
  });

  it("asks nothing of the hotel team, who add no lines, while there are none", async () => {
    await renderWithApi(page, budgetApi(weddingsMe(["HT"]), { lines: [] }).fetch);
    const none = await inside("budget-none");
    expect(none.getByText(/once it is planned/)).toBeOnTheScreen();
    expect(none.queryByRole("button")).toBeNull();
  });

  it("says that it could not be read, and tries again", async () => {
    const down = { [BUDGET]: () => failure("internal", 500) };
    await renderWithApi(page, budgetApi(priyasMe(), { routes: down }).fetch);
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
  });
});

describe("who works on it (permission-matrix §5.7)", () => {
  it("shows the hotel team its own lines and their costs, and no total of them", async () => {
    const api = budgetApi(weddingsMe(["HT"]), { lines: [HALL], readsAllCosts: false });
    await renderWithApi(page, api.fetch);
    expect(await screen.findByTestId(`budget-line-${HALL.id}`)).toBeOnTheScreen();
    expect(screen.getAllByText("₹8,20,000")).toHaveLength(1);
    hasNone("budget-margin", "budget-add", "budget-ask", "budget-show");
  });

  it("never asks for the costs for someone who may not know them", async () => {
    const api = budgetApi(onBothWeddings(weddingsMe(["CD"])));
    await renderWithApi(page, api.fetch);
    expect(await screen.findByTestId(`budget-line-${HALL.id}`)).toBeOnTheScreen();
    expect(api.sent.some(({ path }) => path.endsWith("/costs"))).toBe(false);
    expect(screen.queryByText("Our cost")).toBeNull();
    hasNone("budget-margin", "budget-add", "budget-ask", "budget-show");
  });

  it("is only to read once the wedding is finished, and asks nothing while it is on hold", async () => {
    const as = (wedding: object) => ({
      routes: { [`/projects-admin/weddings/${WEDDING_ID}`]: () => ok(weddingFixture(wedding)) },
    });
    const hold = { reason: "Waiting", clientMessage: null, statusBefore: "planning" };
    const held = as({ status: "on_hold", hold });
    await renderWithApi(page, budgetApi(weddingsMe(["SA"]), held).fetch);
    expect(await screen.findByTestId("budget-add")).toBeOnTheScreen();
    hasNone("budget-ask");
    await screen.unmount();
    await renderWithApi(page, budgetApi(weddingsMe(["SA"]), as({ status: "closed" })).fetch);
    await screen.findByTestId(`budget-line-${HALL.id}`);
    hasNone("budget-add", "budget-ask", "budget-show");
  });
});

describe("adding a line", () => {
  it("sends the amounts in paise, and the cost of someone who may set it", async () => {
    const api = budgetApi(priyasMe());
    await renderWithApi(page, api.fetch);
    await press("budget-add");
    await press("budget-submit");
    expect(await screen.findByText("Say what it is for")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("budget-title", "Mandap flowers");
    await press("budget-category");
    await fireEvent.press(await screen.findByRole("radio", { name: "Décor" }));
    await type("budget-planned-amount", "250000");
    await type("budget-cost", "200000");
    await press("budget-submit");
    expect(await screen.findByText("Mandap flowers is in the budget")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        method: "POST",
        path: `${BUDGET}/lines`,
        body: {
          title: "Mandap flowers",
          categoryId: DECOR.id,
          estimate: rupees(250_000),
          cost: rupees(200_000),
        },
      },
    ]);
  });
});

describe("showing lines to the family, and asking for its yes", () => {
  it("stops a Project Manager from asking what moves the budget too far, and not a Super Admin", async () => {
    const lines = [FLOWERS, { ...HALL, estimate: rupees(1_300_000) }, BAND];
    await renderWithApi(page, budgetApi(priyasMe(), { lines }).fetch);
    await press("budget-ask");
    await press("budget-lines-all");
    const size = await inside("budget-asked-size");
    expect(size.getByText("A Super Admin has to ask this")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "A Super Admin asks this one" })).toBeDisabled();
    await screen.unmount();
    await renderWithApi(page, budgetApi(weddingsMe(["SA"]), { lines }).fetch);
    await press("budget-ask");
    await press("budget-lines-all");
    expect(
      (await inside("budget-asked-size")).getByText("This moves the whole budget by 18.2%"),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Ask about 2 lines" })).toBeEnabled();
  });

  it("asks about the ticked lines that have an amount", async () => {
    const replanned = { ...HALL, estimate: rupees(1_200_000) };
    const api = budgetApi(priyasMe(), { lines: [FLOWERS, replanned, BAND, LIGHTS] });
    await renderWithApi(page, api.fetch);
    await press("budget-ask");
    const sheet = await inside("budget-lines-sheet");
    // One with the family already, and one with no amount, can't be asked about.
    expect(sheet.queryByTestId(`budget-choose-${BAND.id}`)).toBeNull();
    expect(sheet.queryByTestId(`budget-choose-${LIGHTS.id}`)).toBeNull();
    expect(sheet.getByRole("button", { name: "Tick a line first" })).toBeDisabled();
    await press("budget-lines-all");
    expect(sheet.getByText("2 lines, ₹16,00,000 in all.")).toBeOnTheScreen();
    await press("budget-lines-send");
    expect(await screen.findByText("The family is asked about 2 lines")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { path: `${BUDGET}/approvals`, body: { lineIds: [FLOWERS.id, HALL.id] } },
    ]);
  });

  it("shows the ones it is not shown yet, without asking", async () => {
    const api = budgetApi(priyasMe());
    await renderWithApi(page, api.fetch);
    await press("budget-show");
    await press(`budget-choose-${FLOWERS.id}`);
    await press("budget-lines-send");
    expect(await screen.findByText("The family sees 1 line more")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      { path: `${BUDGET}/sharing`, body: { lineIds: [FLOWERS.id], clientVisible: true } },
    ]);
  });
});

describe("a hotel's proposal the family accepted", () => {
  it("goes on the budget at its price, under Venue and rooms unless told otherwise", async () => {
    const api = budgetApi(priyasMe(), { proposals: [PROPOSAL] });
    await renderWithApi(page, api.fetch);
    const band = await inside("budget-open-proposals");
    expect(
      band.getByText("Raj Niwas Palace is accepted, and isn’t in the budget yet"),
    ).toBeOnTheScreen();
    await press("budget-from-proposal");
    await waitFor(() => expect(screen.getByTestId(`budget-proposal-${PROPOSAL.id}`)).toBeEnabled());
    await press(`budget-proposal-${PROPOSAL.id}`);
    expect(await screen.findByText("Raj Niwas Palace is in the budget")).toBeOnTheScreen();
    expect(written(api)).toMatchObject([
      {
        path: `${BUDGET}/proposals`,
        body: { proposalId: PROPOSAL.id, categoryId: ROOMS.id },
      },
    ]);
  });

  it("is not offered to someone who adds no lines", async () => {
    const api = budgetApi(weddingsMe(["HT"]), { lines: [HALL], proposals: [PROPOSAL] });
    await renderWithApi(page, api.fetch);
    await screen.findByTestId(`budget-line-${HALL.id}`);
    hasNone("budget-open-proposals");
    expect(api.sent.some(({ path }) => path === `${BUDGET}/proposals`)).toBe(false);
  });
});

describe("a wedding's money on its own page", () => {
  it("says what is approved of the plan, and opens the budget", async () => {
    await renderWithApi(overview, budgetApi(priyasMe()).fetch);
    const money = await inside("wedding-money");
    expect(money.getByText("₹10,00,000")).toBeOnTheScreen();
    expect(money.getByText(/^Of ₹16,50,000 planned/)).toBeOnTheScreen();
    expect(await screen.findByTestId("budget-margin")).toBeOnTheScreen();
    await press("wedding-budget-link");
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/weddings/[projectId]/budget",
      params: { projectId: WEDDING_ID },
    });
  });

  it("is left out while the budget is empty", async () => {
    const empty = {
      [BUDGET]: () => ok(budgetOf([])),
      [`${BUDGET}/costs`]: () => ok(costsOf([])),
    };
    const api = budgetApi(priyasMe(), { routes: empty });
    await renderWithApi(overview, api.fetch);
    await waitFor(() => expect(api.sent.some(({ path }) => path === BUDGET)).toBe(true));
    expect(await screen.findByTestId("wedding-facts")).toBeOnTheScreen();
    hasNone("wedding-money", "budget-margin");
  });
});
