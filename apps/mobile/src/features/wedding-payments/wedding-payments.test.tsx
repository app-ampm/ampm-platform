import type { IssuedInvoice, MeResponse } from "@ampm/core";

import { failure, heldBack } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { onBothWeddings } from "../tasks/tasks.test-utils";
import { FLOWERS, HALL, rupees } from "../wedding-budget/wedding-budget.test-utils";
import { WeddingScreen } from "../weddings/wedding-screen";
import {
  priyasMe,
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import {
  ASKED,
  BILLS,
  DRAFT_INVOICE,
  FLORIST_BILL,
  HELD,
  id,
  INVOICE,
  PALACE_BILL,
  PAPER,
  PAYMENTS,
  paymentsApi,
  PLANNED,
  REST,
} from "./wedding-payments.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const page = <WeddingScreen projectId={WEDDING_ID} section="payments" />;
const PAID_INVOICE: IssuedInvoice = {
  ...INVOICE,
  id: id("90"),
  number: "SAMPLE/26-27/009",
  amount: rupees(500_000),
  status: "paid",
};
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const inside = async (testID: string) => within(await screen.findByTestId(testID));

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("a wedding's payments (Admin-Invoices, TW-81, TW-82, D-325)", () => {
  it.each([1440, 390])(
    "show its milestones, each with its invoice, and what is next, at %i",
    async (width) => {
      mockWindow.width = width;
      const milestones = [{ ...HELD, invoice: PAID_INVOICE }, ASKED, REST];
      await renderWithApi(page, paymentsApi(weddingsMe(["SA"]), { milestones }).fetch);
      expect(await screen.findByText("₹15,00,000 invoiced, ₹5,00,000 paid.")).toBeOnTheScreen();
      const parts = await inside("milestones-table");
      for (const words of ["₹5,00,000", "Paid 1 Nov", "₹10,00,000", "1 Dec", "The rest"]) {
        expect(parts.getByText(words)).toBeOnTheScreen();
      }
      expect(parts.getByText(INVOICE.number)).toBeOnTheScreen();
      expect(parts.getByText("With the family")).toBeOnTheScreen();
      expect((await inside("how-they-pay")).getByText("AMPM-2026-001")).toBeOnTheScreen();
      const next = await inside("next-invoice");
      expect(next.getByText(`The rest for “${REST.name}”.`)).toBeOnTheScreen();
    },
  );

  it("keeps a bill that is being written down when the milestones arrive after it", async () => {
    const { fetch, arrive } = heldBack(paymentsApi(weddingsMe(["SA"])).fetch, PAYMENTS);
    await renderWithApi(page, fetch);
    await press("bill-add-hotel");
    await type("invoice-number", "GP/71");
    expect(screen.queryByTestId("milestones-table")).toBeNull();
    arrive();
    expect(await screen.findByTestId("milestones-table")).toBeOnTheScreen();
    expect(screen.getByTestId("invoice-number")).toHaveDisplayValue("GP/71");
  });

  it("opens a milestone from its row", async () => {
    await renderWithApi(page, paymentsApi(weddingsMe(["FA"])).fetch);
    const parts = await inside("milestones-table");
    await fireEvent.press(
      parts.getByLabelText(`${ASKED.name}, invoice ${INVOICE.number}, ₹10,00,000, Due 1 Dec`),
    );
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/weddings/[projectId]/payments/[milestoneId]",
      params: { projectId: WEDDING_ID, milestoneId: ASKED.id },
    });
  });

  it("starts from the first milestone, which a wedding has none of", async () => {
    const api = paymentsApi(weddingsMe(["FA"]), { milestones: [] });
    await renderWithApi(page, api.fetch);
    const none = await inside("payments-none");
    await fireEvent.press(none.getByRole("button", { name: "Add a milestone" }));
    await press("milestone-sheet-save");
    expect((await screen.findAllByText(/Say what it is for/)).length).toBeGreaterThan(0);
    await type("milestone-name", "To hold your dates");
    await type("milestone-amount", "5,00,000");
    await press("milestone-sheet-save");
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({
          method: "POST",
          path: `${PAYMENTS}/milestones`,
          body: { name: "To hold your dates", amount: rupees(500_000), dueDate: null },
        }),
      ]),
    );
  });

  it.each([
    ["written with no file", DRAFT_INVOICE, "Attach its file", "next-send"],
    ["ready", { ...DRAFT_INVOICE, file: PAPER }, "Look at it", "next-write"],
  ])("leads to the next step of an invoice that is %s", async (_what, invoice, open, gone) => {
    const milestones = [ASKED, { ...PLANNED, invoice }];
    await renderWithApi(page, paymentsApi(weddingsMe(["FA"]), { milestones }).fetch);
    const next = await inside("next-invoice");
    expect(next.getByText(new RegExp(`Invoice ${DRAFT_INVOICE.number}`))).toBeOnTheScreen();
    expect(next.getByText(open)).toBeOnTheScreen();
    expect(next.queryByTestId(gone)).toBeNull();
  });

  it("asks for the invoice of a part that was paid before it had one", async () => {
    await renderWithApi(page, paymentsApi(weddingsMe(["FA"])).fetch);
    const next = await inside("next-invoice");
    expect(next.getByText(`₹5,00,000 for “${HELD.name}”, paid 1 November.`)).toBeOnTheScreen();
    await press("next-write");
    expect(await screen.findByText(new RegExp(`For “${HELD.name}”`))).toBeOnTheScreen();
  });

  it("sends the next one from here once it is ready", async () => {
    const milestones = [{ ...PLANNED, invoice: { ...DRAFT_INVOICE, file: PAPER } }];
    const api = paymentsApi(weddingsMe(["FA"]), { milestones });
    await renderWithApi(page, api.fetch);
    await press("next-send");
    await fireEvent.press((await inside("milestone-ask")).getByRole("button", { name: "Send it" }));
    await waitFor(() =>
      expect(written(api)[0]?.path).toBe(`${PAYMENTS}/invoices/${DRAFT_INVOICE.id}/send`),
    );
  });

  it("keeps the cancelled ones, with why", async () => {
    const gone = {
      ...DRAFT_INVOICE,
      id: id("93"),
      status: "cancelled" as const,
      cancelReason: "The amount was wrong",
      milestoneName: ASKED.name,
    };
    await renderWithApi(page, paymentsApi(weddingsMe(["FA"]), { cancelled: [gone] }).fetch);
    const cancelled = await inside("cancelled-invoices");
    expect(cancelled.getByText("“The amount was wrong”")).toBeOnTheScreen();
    expect(cancelled.getByText(/never sent/)).toBeOnTheScreen();
  });

  it("says which half could not be read, and shows the other", async () => {
    const routes = { [PAYMENTS]: () => failure("internal", 500) };
    await renderWithApi(page, paymentsApi(weddingsMe(["FA"]), { routes }).fetch);
    expect(await screen.findByRole("button", { name: /try again/i })).toBeOnTheScreen();
    expect(await screen.findByTestId("wedding-bills")).toBeOnTheScreen();
  });
});

describe("what the family has paid, where the wedding itself is read", () => {
  it("stands on the overview, with what comes next", async () => {
    const api = paymentsApi(weddingsMe(["FA"]));
    await renderWithApi(<WeddingScreen projectId={WEDDING_ID} section="overview" />, api.fetch);
    const paid = await inside("wedding-payments-link");
    expect(paid.getByText("₹5,00,000")).toBeOnTheScreen();
    expect(paid.getByText(/^Of ₹15,00,000 asked for/)).toBeOnTheScreen();
    expect(paid.getByText(/₹10,00,000 is owed by 1 December 2026/)).toBeOnTheScreen();
  });

  it("stands beside what they approved on the budget", async () => {
    const api = paymentsApi(weddingsMe(["FA"]));
    await renderWithApi(<WeddingScreen projectId={WEDDING_ID} section="budget" />, api.fetch);
    const paid = await inside("budget-paid");
    expect(paid.getByText("₹5,00,000")).toBeOnTheScreen();
  });

  it("is neither shown to the vendor team nor asked for", async () => {
    const api = paymentsApi(onBothWeddings(weddingsMe(["VC"])));
    await renderWithApi(<WeddingScreen projectId={WEDDING_ID} section="budget" />, api.fetch);
    await screen.findByTestId("budget-cards");
    expect(screen.queryByTestId("budget-paid")).toBeNull();
    expect(api.sent.some(({ path }) => path === PAYMENTS)).toBe(false);
  });
});

describe("whose payments each role reads and writes (permission-matrix §5.2, §5.7)", () => {
  const there = (testIDs: readonly string[]) =>
    testIDs.filter((testID) => screen.queryByTestId(testID) !== null);
  const HALVES = ["milestones-table", "wedding-bills"];
  const VERBS = ["milestone-add", "next-invoice", "bill-add-hotel", "bill-add-vendor"];

  it.each<[string, MeResponse, readonly string[], readonly string[]]>([
    ["the Super Admin", weddingsMe(["SA"]), HALVES, VERBS],
    ["Finance", weddingsMe(["FA"]), HALVES, VERBS],
    ["their Project Manager", onBothWeddings(), HALVES, []],
    ["Sales", weddingsMe(["SM"]), ["milestones-table"], []],
    ["the hotel team", weddingsMe(["HT"]), ["wedding-bills"], ["bill-add-hotel"]],
    [
      "the vendor team, on it",
      onBothWeddings(weddingsMe(["VC"])),
      ["wedding-bills"],
      ["bill-add-vendor"],
    ],
  ])("%s", async (_who, me, halves, verbs) => {
    const api = paymentsApi(me);
    await renderWithApi(page, api.fetch);
    await screen.findByTestId("wedding-payments");
    await waitFor(() => expect(there(HALVES)).toEqual(halves));
    expect(there(VERBS)).toEqual(verbs);
    const asked = api.sent.map(({ path }) => path);
    expect(asked.includes(PAYMENTS)).toBe(halves.includes("milestones-table"));
    expect(asked.includes(BILLS)).toBe(halves.includes("wedding-bills"));
  });

  it("are no part of a creative's wedding", async () => {
    await renderWithApi(page, paymentsApi(weddingsMe(["CD"])).fetch);
    expect(await screen.findByText("Payments aren’t part of your role")).toBeOnTheScreen();
  });

  it("read the same to a Project Manager of another wedding as to nobody", async () => {
    await renderWithApi(page, paymentsApi(priyasMe()).fetch);
    await waitFor(() => expect(screen.queryByTestId("next-invoice")).toBeNull());
  });
});

describe("what hotels and vendors ask for", () => {
  it("stands apart in the panel no client sees, what is owed first", async () => {
    await renderWithApi(page, paymentsApi(weddingsMe(["FA"])).fetch);
    const bills = await inside("wedding-bills");
    expect(bills.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(await bills.findByText("₹4,20,000 asked for, ₹60,000 paid")).toBeOnTheScreen();
    expect(
      bills.getByLabelText(
        "Marigold Lane, invoice ML-88, From 20 October 2026, for Flowers, we pay ₹1,20,000, Three days late",
      ),
    ).toBeOnTheScreen();
    await press(`bill-${FLORIST_BILL.id}`);
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: "/weddings/[projectId]/bills/[billId]",
      params: { projectId: WEDDING_ID, billId: FLORIST_BILL.id },
    });
  });

  it("names the one side its reader looks after", async () => {
    const api = paymentsApi(weddingsMe(["HT"]), { bills: [PALACE_BILL] });
    await renderWithApi(page, api.fetch);
    const bills = await inside("wedding-bills");
    expect(bills.getByRole("header", { name: "Bills from hotels" })).toBeOnTheScreen();
  });

  it("is written down with who it is from and the line it is spent on", async () => {
    const api = paymentsApi(onBothWeddings(weddingsMe(["VC"])), { bills: [] });
    await renderWithApi(page, api.fetch);
    await press("bill-add-vendor");
    await press("bill-save");
    expect((await screen.findAllByText(/Say who the vendor is/)).length).toBeGreaterThan(0);
    expect(written(api)).toEqual([]);
    await type("bill-vendor", "Monsoon Frames");
    await type("invoice-number", "MF-118");
    await type("invoice-amount", "75000");
    await press("invoice-due-open");
    await fireEvent.press(await screen.findByRole("button", { name: "Friday 20 November 2026" }));
    await press("bill-line");
    // Only what is bought from a vendor: the hall is the hotel's.
    expect(screen.queryByText(HALL.title)).toBeNull();
    await fireEvent.press(await screen.findByText(FLOWERS.title));
    await press("bill-save");
    await waitFor(() =>
      expect(written(api)[0]).toMatchObject({
        method: "POST",
        path: BILLS,
        body: {
          number: "MF-118",
          issueDate: "2026-11-06",
          dueDate: "2026-11-20",
          cost: rupees(75_000),
          supplier: { party: "vendor", name: "Monsoon Frames" },
          lineId: FLOWERS.id,
        },
      }),
    );
  });
});
