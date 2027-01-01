import type { MeResponse, PaymentsViews } from "@ampm/core";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
import { InNewLook } from "../../test/new-look";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { onBothWeddings } from "../tasks/tasks.test-utils";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import {
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsApi,
  weddingsMe,
} from "../weddings/weddings.test-utils";
import { OwedDoor } from "./owed-door";
import { OwedScreen } from "./owed-screen";
import { LATE_BILL, LATE_PART, NO_VIEWS } from "./wedding-payments.test-utils";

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
const CLIENTS: PaymentsViews = {
  ...NO_VIEWS,
  late: { count: 1, owed: rupees(600_000) },
  soon: { count: 1, owed: rupees(400_000) },
  paid: 2,
};
const SUPPLIERS: PaymentsViews = { ...NO_VIEWS, late: { count: 1, owed: rupees(60_000) } };

/** One late milestone and one due soon, and one late bill, each in its own view. */
function owedApi(
  me: MeResponse,
  routes: Parameters<typeof weddingsApi>[1] = {},
  clients: PaymentsViews = CLIENTS,
) {
  // The request that is being answered is the last one written down.
  const view = (): string => api.sent.at(-1)?.query.get("view") ?? "none";
  const api = weddingsApi(me, {
    [MILESTONES_OWED]: () => {
      const late = clients.late.count > 0 ? [LATE_PART] : [];
      const items = { late, soon: [SOON_PART] }[view()] ?? [];
      return ok({ items, nextCursor: null, views: clients });
    },
    [BILLS_OWED]: () =>
      ok({ items: view() === "late" ? [LATE_BILL] : [], nextCursor: null, views: SUPPLIERS }),
    ...routes,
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

describe("the payments of every wedding (ADue, TW-82, D-325)", () => {
  it.each([1440, 390])("open on what is due now, both ways, at %i wide", async (width) => {
    mockWindow.width = width;
    await show(weddingsMe(["FA"]));
    const late = await inside("owed-clients-late");
    expect(await late.findByText("Ananya & Kabir")).toBeOnTheScreen();
    expect(late.getByText("Before the invitations go, ₹6,00,000")).toBeOnTheScreen();
    expect(late.getByText("Five days late")).toBeOnTheScreen();
    const soon = await inside("owed-clients-soon");
    expect(await soon.findByText("20 November")).toBeOnTheScreen();
    const suppliers = await inside("owed-suppliers");
    expect(await suppliers.findByText("Marigold Lane")).toBeOnTheScreen();
    expect(suppliers.getByText("For Ananya & Kabir, ₹60,000")).toBeOnTheScreen();
  });

  it("say what comes in and goes out, and what of it is late", async () => {
    await show(weddingsMe(["FA"]));
    const comingIn = await inside("owed-figures-in");
    expect(comingIn.getByText("₹10,00,000")).toBeOnTheScreen();
    expect(comingIn.getByText("₹6,00,000 of it is late")).toBeOnTheScreen();
    const goingOut = await inside("owed-figures-out");
    expect(goingOut.getByText("₹60,000")).toBeOnTheScreen();
    expect(goingOut.getByText("All of it is late")).toBeOnTheScreen();
  });

  it("keep the mark that no client sees what AMPM pays, on that list alone", async () => {
    await show(weddingsMe(["FA"]));
    const suppliers = await inside("owed-suppliers");
    expect(suppliers.getByText("Only the team sees this")).toBeOnTheScreen();
    expect((await inside("owed-clients")).queryByText("Only the team sees this")).toBeNull();
  });

  it("open the milestone and the invoice they are about", async () => {
    await show(weddingsMe(["FA"]));
    await fireEvent.press(await screen.findByLabelText(/^Ananya & Kabir, Before the invitations/));
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, milestoneId: LATE_PART.id } }),
    );
    await fireEvent.press(await screen.findByLabelText(/^Marigold Lane, invoice ML-88/));
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, billId: LATE_BILL.id } }),
    );
  });

  it("count each view over both lists, and ask the server for the one that is picked", async () => {
    const api = await show(weddingsMe(["FA"]));
    expect((await inside("owed-show-due")).getByText("3")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("owed-show-paid"));
    expect(await screen.findByText("What families have paid")).toBeOnTheScreen();
    expect(await screen.findByText("No milestone is paid yet.")).toBeOnTheScreen();
    const paid = api.sent.filter(({ query }) => query.get("view") === "paid");
    expect(paid.map(({ path }) => path).sort()).toEqual([BILLS_OWED, MILESTONES_OWED]);
    expect(screen.queryByTestId("owed-first")).toBeNull();
  });

  it("open on what is due later while that is all there is", async () => {
    const later = { ...NO_VIEWS, later: { count: 2, owed: rupees(900_000) } };
    const me = weddingsMe(["SM"]);
    await show(me, owedApi(me, {}, later));
    expect(await screen.findByTestId("owed-clients-later")).toBeOnTheScreen();
  });

  it("say so once when no family is late and nothing is due", async () => {
    const none = () => ok({ items: [], nextCursor: null, views: NO_VIEWS });
    const me = weddingsMe(["FA"]);
    await show(me, owedApi(me, { [MILESTONES_OWED]: none, [BILLS_OWED]: none }));
    expect(
      await screen.findByText("No family is late, and nothing is due in the next 30 days."),
    ).toBeOnTheScreen();
    expect(await screen.findByText("Nothing is to be paid in the next 30 days.")).toBeOnTheScreen();
    expect(screen.queryByTestId("owed-clients-late")).toBeNull();
  });

  it("offer to try again, each list for itself", async () => {
    const me = weddingsMe(["FA"]);
    await show(me, owedApi(me, { [MILESTONES_OWED]: () => failure("internal", 500) }));
    const clients = await inside("owed-clients-soon");
    expect(await clients.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
    expect(await screen.findByText("Marigold Lane")).toBeOnTheScreen();
    expect(screen.queryByTestId("owed-first")).toBeNull();
  });
});

describe("the family that is late the longest", () => {
  it.each([1440, 390])("stands on the one ivory card, with the way to it, at %i", async (width) => {
    mockWindow.width = width;
    await show(weddingsMe(["FA"]));
    const first = await inside("owed-first");
    expect(first.getByText("Call this family?")).toBeOnTheScreen();
    expect(
      first.getByText("Ananya & Kabir: Before the invitations go, ₹6,00,000. Five days late."),
    ).toBeOnTheScreen();
    await fireEvent.press(first.getByTestId("owed-first-open"));
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, milestoneId: LATE_PART.id } }),
    );
  });

  it("is looked up, not called, once they say they have paid", async () => {
    const said = { ...LATE_PART, saidPaidAt: "2026-11-05T06:30:00.000Z" };
    const me = weddingsMe(["FA"]);
    const items = () => ok({ items: [said], nextCursor: null, views: CLIENTS });
    await show(me, owedApi(me, { [MILESTONES_OWED]: items }));
    expect((await inside("owed-first")).getByText("Did this one arrive?")).toBeOnTheScreen();
  });

  it("is nobody while no family is late", async () => {
    const me = weddingsMe(["FA"]);
    await show(me, owedApi(me, {}, { ...CLIENTS, late: NO_VIEWS.late }));
    expect(await screen.findByText(/^Before the wedding/)).toBeOnTheScreen();
    expect(screen.queryByTestId("owed-first")).toBeNull();
  });
});

describe("who reads what (permission-matrix §5.2, §5.7)", () => {
  it.each<[string, MeResponse, boolean, boolean]>([
    ["Finance", weddingsMe(["FA"]), true, true],
    ["a Project Manager, of their own weddings", onBothWeddings(), true, true],
    ["Sales, who reads no supplier's", weddingsMe(["SM"]), true, false],
    ["the hotel team, who reads no client's", weddingsMe(["HT"]), false, true],
  ])("%s", async (_who, me, clients, suppliers) => {
    const api = await show(me);
    await screen.findByTestId("owed-figures");
    expect(screen.queryByTestId("owed-clients") !== null).toBe(clients);
    expect(screen.queryByTestId("owed-suppliers") !== null).toBe(suppliers);
    const asked = (path: string) => api.sent.some((request) => request.path === path);
    expect([asked(MILESTONES_OWED), asked(BILLS_OWED)]).toEqual([clients, suppliers]);
    if (suppliers) return;
    // Nor is there a word, a lock or an empty place that says there is more.
    expect(screen.queryByText("Only the team sees this")).toBeNull();
    expect(screen.queryByText(/hotels|vendors|we owe|going out/i)).toBeNull();
  });

  it("is nobody while weddings are switched off, and nothing is asked", async () => {
    const api = await show(weddingsMe(["FA"], { features: [] }));
    expect(await screen.findByTestId("owed-off")).toBeOnTheScreen();
    expect(api.sent.map(({ path }) => path)).toEqual(["/me"]);
  });
});

describe("the way there from Finance on a phone", () => {
  it("leads there, and is not there while weddings are switched off", async () => {
    await renderWithApi(<OwedDoor />, owedApi(weddingsMe(["FA"])).fetch);
    await fireEvent.press(await screen.findByTestId("finance-weddings"));
    expect(mockPush).toHaveBeenCalledWith("/finance/weddings");
  });

  it("is left out with the switch off", async () => {
    const api = owedApi(weddingsMe(["FA"], { features: [] }));
    await renderWithApi(<OwedDoor />, api.fetch);
    await waitFor(() => expect(api.sent).toHaveLength(1));
    expect(screen.queryByTestId("finance-weddings")).toBeNull();
  });

  it("leaves the way to the reports to the menu, where there is one", async () => {
    mockWindow.width = 390;
    await show(weddingsMe(["PM"]));
    await screen.findByTestId("owed-figures");
    expect(screen.queryByTestId("finance-reports")).toBeNull();
  });

  it("goes on to the reports for a role whose Finance opens here (D-342)", async () => {
    mockWindow.width = 390;
    await renderWithApi(<OwedScreen />, owedApi(weddingsMe(["PM"])).fetch);
    await fireEvent.press(await screen.findByTestId("finance-reports"));
    expect(mockPush).toHaveBeenLastCalledWith("/finance/reports");
    await screen.unmount();
    await renderWithApi(<OwedScreen />, owedApi(weddingsMe(["FA"])).fetch);
    await screen.findByTestId("owed-figures");
    expect(screen.queryByTestId("finance-reports")).toBeNull();
  });
});
