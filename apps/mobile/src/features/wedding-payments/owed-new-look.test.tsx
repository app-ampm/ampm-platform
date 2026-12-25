import type { MeResponse, PaymentsViews } from "@ampm/core";

import { ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import {
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
} from "../weddings/weddings.test-utils";
import { OwedScreen } from "./owed-screen";
import { LATE_BILL, LATE_PART, NO_VIEWS } from "./wedding-payments.test-utils";

/* The payments of every wedding in the team's new look (D-363): figures in one line, two lists, no doors. */

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const MILESTONES_OWED = "/projects-admin/payment-milestones";
const BILLS_OWED = "/projects-admin/bills";
const SOON_PART = {
  ...LATE_PART,
  id: "018f0000-0000-7000-8000-00000000d0e1",
  name: "Before the wedding",
  dueDate: "2026-11-20",
};
const CLIENTS = {
  ...NO_VIEWS,
  late: { count: 1, owed: rupees(600_000) },
  soon: { count: 1, owed: rupees(400_000) },
};
const SUPPLIERS = { ...NO_VIEWS, late: { count: 1, owed: rupees(60_000) } };

/** One late milestone and one due soon, each in its own view, and one late bill. */
function owedApi(me: MeResponse, clients: PaymentsViews = CLIENTS) {
  const api = weddingsApi(me, {
    [MILESTONES_OWED]: () => {
      // The request that is being answered is the last one written down.
      const view = api.sent.at(-1)?.query.get("view") ?? "late";
      const items = view === "soon" ? [SOON_PART] : [LATE_PART];
      return ok({ items, nextCursor: null, views: clients });
    },
    [BILLS_OWED]: () => ok({ items: [LATE_BILL], nextCursor: null, views: SUPPLIERS }),
  });
  return api;
}

const show = async (me: MeResponse, api = owedApi(me)) => {
  await renderWithApi(
    <InNewLook me={me}>
      <OwedScreen />
    </InNewLook>,
    api.fetch,
  );
  return api;
};
const inside = async (testID: string) => within(await screen.findByTestId(testID));

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the payments of every wedding in the team's new look (D-363)", () => {
  it("says what comes in and goes out, and what of it is late", async () => {
    await show(weddingsMe(["FA"]));
    const comingIn = await inside("owed-figures-in");
    expect(comingIn.getByText("₹10,00,000")).toBeOnTheScreen();
    expect(comingIn.getByText("₹6,00,000 of it is late")).toBeOnTheScreen();
    const goingOut = await inside("owed-figures-out");
    expect(goingOut.getByText("₹60,000")).toBeOnTheScreen();
    expect(goingOut.getByText("All of it is late")).toBeOnTheScreen();
  });

  it("keeps the mark that no client sees what AMPM pays, on the page without a box", async () => {
    await show(weddingsMe(["FA"]));
    const suppliers = await inside("owed-suppliers");
    expect(await suppliers.findByText("Marigold Lane")).toBeOnTheScreen();
    expect(suppliers.getByText("Only the team sees this")).toBeOnTheScreen();
    expect((await inside("owed-clients")).queryByText("Only the team sees this")).toBeNull();
  });

  it("opens a desk's list on what is late, and shows another part by the pick", async () => {
    const api = await show(weddingsMe(["FA"]));
    const clients = await inside("owed-clients");
    expect(await clients.findByText("Five days late")).toBeOnTheScreen();
    expect(screen.queryByTestId("owed-first")).toBeNull();
    await fireEvent.press(screen.getByTestId("owed-milestones-show"));
    await fireEvent.press(await screen.findByText("Paid"));
    await waitFor(() =>
      expect(
        api.sent.some(
          ({ path, query }) => path === MILESTONES_OWED && query.get("view") === "paid",
        ),
      ).toBe(true),
    );
  });

  it("gives a phone the longest late payment first, then what is due next", async () => {
    mockWindow.width = 390;
    await show(weddingsMe(["FA"]));
    const first = await inside("owed-first");
    expect(first.getByText("Five days late")).toBeOnTheScreen();
    expect(first.getByText("₹6,00,000")).toBeOnTheScreen();
    await fireEvent.press(first.getByTestId("owed-first-open"));
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, milestoneId: LATE_PART.id } }),
    );
    const clients = await inside("owed-clients");
    expect(await clients.findByTestId(`owed-milestones-row-${SOON_PART.id}`)).toBeOnTheScreen();
    expect(clients.queryByTestId(`owed-milestones-row-${LATE_PART.id}`)).toBeNull();
  });

  it("opens a phone's list on the late ones when there are more of them", async () => {
    mockWindow.width = 390;
    const me = weddingsMe(["FA"]);
    await show(me, owedApi(me, { ...CLIENTS, late: { ...CLIENTS.late, count: 2 } }));
    const clients = await inside("owed-clients");
    expect(await clients.findByTestId(`owed-milestones-row-${LATE_PART.id}`)).toBeOnTheScreen();
  });

  it("has no gold card on a phone while no family is late", async () => {
    mockWindow.width = 390;
    const me = weddingsMe(["FA"]);
    await show(me, owedApi(me, { ...CLIENTS, late: NO_VIEWS.late }));
    await screen.findByTestId("owed-figures-in");
    expect(await screen.findByText(/^Before the wedding/)).toBeOnTheScreen();
    expect(screen.queryByTestId("owed-first")).toBeNull();
  });

  it("opens the bill a phone's row is about", async () => {
    mockWindow.width = 390;
    await show(weddingsMe(["FA"]));
    await fireEvent.press(await screen.findByTestId(`owed-bills-row-${LATE_BILL.id}`));
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, billId: LATE_BILL.id } }),
    );
  });

  it.each<[string, MeResponse, boolean, boolean]>([
    ["Sales, who reads no supplier's", weddingsMe(["SM"]), true, false],
    ["the hotel team, who reads no client's", weddingsMe(["HT"]), false, true],
  ])("shows %s their own half alone, on a phone too", async (_who, me, clients, suppliers) => {
    mockWindow.width = 390;
    const api = await show(me);
    await screen.findByTestId("owed-figures");
    expect(screen.queryByTestId("owed-clients") !== null).toBe(clients);
    expect(screen.queryByTestId("owed-suppliers") !== null).toBe(suppliers);
    expect(api.sent.some(({ path }) => path === MILESTONES_OWED)).toBe(clients);
    expect(api.sent.some(({ path }) => path === BILLS_OWED)).toBe(suppliers);
  });

  it("leaves the way to the reports to the menu", async () => {
    mockWindow.width = 390;
    await show(weddingsMe(["PM"]));
    await screen.findByTestId("owed-figures");
    expect(screen.queryByTestId("finance-reports")).toBeNull();
  });
});
