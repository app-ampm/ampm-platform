import type { MeResponse, WeddingBill } from "@ampm/core";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { onBothWeddings } from "../tasks/tasks.test-utils";
import { FLOWERS, rupees } from "../wedding-budget/wedding-budget.test-utils";
import {
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { BillScreen } from "./bill-screen";
import { BILLS, FLORIST_BILL, PALACE_BILL, paymentsApi } from "./wedding-payments.test-utils";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const inside = async (testID: string) => within(await screen.findByTestId(testID));
const at = ({ id }: WeddingBill): string => `${BILLS}/${id}`;

/** Shows one bill of a wedding that has it alone. */
async function show(bill: WeddingBill, me: MeResponse = weddingsMe(["FA"])) {
  const api = paymentsApi(me, { bills: [bill] });
  await renderWithApi(<BillScreen projectId={WEDDING_ID} billId={bill.id} />, api.fetch);
  await screen.findByTestId("fact-standing");
  return api;
}

const PAID: WeddingBill = { ...FLORIST_BILL, status: "paid", paid: FLORIST_BILL.cost };
const CANCELLED: WeddingBill = {
  ...PALACE_BILL,
  status: "cancelled",
  cancelReason: "They took it back",
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
});

describe("one hotel's or vendor's bill (TW-81, D-325)", () => {
  it.each([1440, 390])("shows what it asks for and what we paid, at %i wide", async (width) => {
    mockWindow.width = width;
    await show(FLORIST_BILL);
    expect(screen.getByRole("header", { name: "Marigold Lane" })).toBeOnTheScreen();
    expect(screen.getByText("Three days late")).toBeOnTheScreen();
    const money = await inside("bill-money");
    expect(money.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(
      money.getByText("₹60,000 of it is paid. ₹60,000 was due on 3 November 2026."),
    ).toBeOnTheScreen();
    expect(money.getByText("₹60,000 on 30 October 2026")).toBeOnTheScreen();
  });

  it("leads to the line of the budget it is spent on", async () => {
    await show(FLORIST_BILL);
    await press("bill-line-link");
    expect(mockPush).toHaveBeenLastCalledWith(
      expect.objectContaining({ params: { projectId: WEDDING_ID, lineId: FLOWERS.id } }),
    );
  });

  it("reads the same for one that is not there and one that is not theirs", async () => {
    const api = paymentsApi(weddingsMe(["HT"]), { bills: [PALACE_BILL] });
    await renderWithApi(<BillScreen projectId={WEDDING_ID} billId={FLORIST_BILL.id} />, api.fetch);
    expect(await screen.findByText("This invoice isn’t here")).toBeOnTheScreen();
  });
});

describe("what may be done about it (permission-matrix §5.7)", () => {
  const VERBS = ["bill-edit", "bill-cancel", "bill-pay", "invoice-file-attach"];
  it.each<[string, MeResponse, WeddingBill, readonly string[]]>([
    ["Finance, one nothing was paid on", weddingsMe(["FA"]), PALACE_BILL, VERBS],
    [
      "Finance, one that is part paid",
      weddingsMe(["FA"]),
      FLORIST_BILL,
      ["bill-edit", "bill-pay", "invoice-file-attach"],
    ],
    ["Finance, one that is paid", weddingsMe(["FA"]), PAID, ["bill-edit", "invoice-file-attach"]],
    ["Finance, a cancelled one", weddingsMe(["FA"]), CANCELLED, []],
    [
      "the vendor team, one with no file yet",
      onBothWeddings(weddingsMe(["VC"])),
      FLORIST_BILL,
      ["invoice-file-attach"],
    ],
    ["the hotel team, one with its file", weddingsMe(["HT"]), PALACE_BILL, []],
    ["the Project Manager", onBothWeddings(), FLORIST_BILL, []],
  ])("%s", async (_who, me, bill, expected) => {
    await show(bill, me);
    expect(VERBS.filter((testID) => screen.queryByTestId(testID) !== null)).toEqual(expected);
  });
});

describe("a change to it", () => {
  it("writes down what was paid, starting from all that is left", async () => {
    const api = await show(FLORIST_BILL);
    await press("bill-pay");
    expect(await screen.findByTestId("paid-amount")).toHaveDisplayValue("60000");
    await type("paid-reference", "NEFT SAMPLE 12");
    await press("pay-sheet-save");
    expect(await screen.findByText("The payment is written down")).toBeOnTheScreen();
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: `${at(FLORIST_BILL)}/payments`,
      body: { amount: rupees(60_000), reference: "NEFT SAMPLE 12" },
    });
  });

  it("takes off a payment written by mistake", async () => {
    const api = await show(FLORIST_BILL);
    const [payment] = FLORIST_BILL.payments;
    await press(`money-${payment?.id ?? ""}-off`);
    const sheet = await inside("take-off-sheet");
    await fireEvent.press(sheet.getByRole("button", { name: "Take it off" }));
    await waitFor(() =>
      expect(written(api)[0]).toMatchObject({
        method: "DELETE",
        path: `${at(FLORIST_BILL)}/payments/${payment?.id ?? ""}`,
      }),
    );
  });

  it("holds what is printed on it once some is paid, and still takes a note", async () => {
    const api = await show(FLORIST_BILL);
    await press("bill-edit");
    expect(await screen.findByText("Some of it is paid")).toBeOnTheScreen();
    for (const printed of ["bill-vendor", "invoice-number", "invoice-amount"]) {
      expect(screen.getByTestId(printed)).toBeDisabled();
    }
    await type("invoice-notes", "The rest in January.");
    await press("bill-save");
    await waitFor(() =>
      expect(written(api)[0]).toMatchObject({
        method: "PATCH",
        path: at(FLORIST_BILL),
        body: { internalNotes: "The rest in January." },
      }),
    );
  });

  it("cancels one with a reason", async () => {
    const api = await show(PALACE_BILL);
    await press("bill-cancel");
    await type("bill-cancel-sheet-reason", "They took it back");
    const sheet = await inside("bill-cancel-sheet");
    await fireEvent.press(sheet.getByRole("button", { name: "Cancel the invoice" }));
    await waitFor(() =>
      expect(written(api)[0]).toMatchObject({
        path: `${at(PALACE_BILL)}/cancel`,
        body: { reason: "They took it back" },
      }),
    );
  });
});
