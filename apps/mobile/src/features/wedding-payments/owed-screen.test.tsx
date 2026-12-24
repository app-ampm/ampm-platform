import type { MeResponse } from "@ampm/core";

import { failure, ok } from "../../test/api";
import { setToday } from "../../test/clock";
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
const LATE = {
  clients: { ...NO_VIEWS, late: { count: 1, owed: rupees(600_000) }, paid: 2 },
  suppliers: { ...NO_VIEWS, late: { count: 1, owed: rupees(60_000) } },
};

/** The API of what is owed, which holds one late milestone and one late bill. */
const owedApi = (me: MeResponse, routes: Parameters<typeof weddingsApi>[1] = {}) =>
  weddingsApi(me, {
    [MILESTONES_OWED]: () => ok({ items: [LATE_PART], nextCursor: null, views: LATE.clients }),
    [BILLS_OWED]: () => ok({ items: [LATE_BILL], nextCursor: null, views: LATE.suppliers }),
    ...routes,
  });
const inside = async (testID: string) => within(await screen.findByTestId(testID));

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("the payments of every wedding (Admin-Payments, TW-82, D-325)", () => {
  it.each([1440, 390])("open on what is late, both ways, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(<OwedScreen />, owedApi(weddingsMe(["FA"])).fetch);
    expect((await inside("owed-late")).getByText("₹6,00,000")).toBeOnTheScreen();
    const toPay = await inside("owed-to-pay");
    expect(toPay.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(toPay.getByText("₹60,000 of it is late")).toBeOnTheScreen();
    const clients = await inside("owed-clients");
    expect(await clients.findByText("Ananya & Kabir")).toBeOnTheScreen();
    expect(clients.getByText("Five days late")).toBeOnTheScreen();
    const suppliers = await inside("owed-suppliers");
    expect(await suppliers.findByText("Marigold Lane")).toBeOnTheScreen();
  });

  it("open the milestone and the invoice they are about", async () => {
    await renderWithApi(<OwedScreen />, owedApi(weddingsMe(["FA"])).fetch);
    await fireEvent.press(await screen.findByLabelText(/^Ananya & Kabir, Before the invitations/));
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, milestoneId: LATE_PART.id } }),
    );
    mockPush.mockClear();
    await fireEvent.press(await screen.findByLabelText(/^Marigold Lane, invoice ML-88/));
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, billId: LATE_BILL.id } }),
    );
  });

  it("ask the server for the view that is picked", async () => {
    const api = owedApi(weddingsMe(["FA"]));
    await renderWithApi(<OwedScreen />, api.fetch);
    await fireEvent.press(await screen.findByTestId("owed-milestones-paid"));
    await waitFor(() =>
      expect(
        api.sent.some(
          ({ path, query }) => path === MILESTONES_OWED && query.get("view") === "paid",
        ),
      ).toBe(true),
    );
  });

  it("say so when nothing is late", async () => {
    const none = () => ok({ items: [], nextCursor: null, views: NO_VIEWS });
    const api = owedApi(weddingsMe(["FA"]), { [MILESTONES_OWED]: none, [BILLS_OWED]: none });
    await renderWithApi(<OwedScreen />, api.fetch);
    expect(await screen.findByText("No family is late.")).toBeOnTheScreen();
    expect(await screen.findByText("We’re late with nobody.")).toBeOnTheScreen();
  });

  it("offer to try again, each list for itself", async () => {
    const api = owedApi(weddingsMe(["FA"]), {
      [MILESTONES_OWED]: () => failure("internal", 500),
    });
    await renderWithApi(<OwedScreen />, api.fetch);
    const clients = await inside("owed-clients");
    expect(await clients.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
    expect(await screen.findByText("Marigold Lane")).toBeOnTheScreen();
  });
});

describe("who reads what (permission-matrix §5.2, §5.7)", () => {
  it.each<[string, MeResponse, boolean, boolean]>([
    ["Finance", weddingsMe(["FA"]), true, true],
    ["a Project Manager, of their own weddings", onBothWeddings(), true, true],
    ["Sales, who reads no supplier's", weddingsMe(["SM"]), true, false],
    ["the hotel team, who reads no client's", weddingsMe(["HT"]), false, true],
  ])("%s", async (_who, me, clients, suppliers) => {
    const api = owedApi(me);
    await renderWithApi(<OwedScreen />, api.fetch);
    await screen.findByTestId("owed-figures");
    expect(screen.queryByTestId("owed-clients") !== null).toBe(clients);
    expect(screen.queryByTestId("owed-suppliers") !== null).toBe(suppliers);
    const asked = (path: string) => api.sent.some((request) => request.path === path);
    expect([asked(MILESTONES_OWED), asked(BILLS_OWED)]).toEqual([clients, suppliers]);
  });

  it("is nobody while weddings are switched off, and nothing is asked", async () => {
    const api = owedApi(weddingsMe(["FA"], { features: [] }));
    await renderWithApi(<OwedScreen />, api.fetch);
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
