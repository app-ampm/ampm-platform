import { Linking } from "react-native";

import type { MeResponse, PaymentMilestone } from "@ampm/core";
import { pickFile } from "@ampm/ui";
import type * as UiModule from "@ampm/ui";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { onBothWeddings } from "../tasks/tasks.test-utils";
import { rupees } from "../wedding-budget/wedding-budget.test-utils";
import {
  renderWithApi,
  TODAY,
  WEDDING_ID,
  weddingsMe,
  written,
} from "../weddings/weddings.test-utils";
import { MilestoneScreen } from "./milestone-screen";
import {
  ASKED,
  DRAFT_INVOICE,
  FIRST_PAYMENT,
  GIVEN_BACK,
  HELD,
  INVOICE,
  milestoneAt,
  PAYMENTS,
  paymentsApi,
  PLANNED,
  WITH_REFUND,
} from "./wedding-payments.test-utils";

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
    back: jest.fn(),
    replace: mockReplace,
    canGoBack: () => true,
  }),
}));
jest.mock("@ampm/ui", () => ({
  ...jest.requireActual<typeof UiModule>("@ampm/ui"),
  pickFile: jest.fn(),
}));

const mockWindow = { width: 1440 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const pageOf = ({ id }: PaymentMilestone) => (
  <MilestoneScreen projectId={WEDDING_ID} milestoneId={id} />
);
const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID));
const type = async (testID: string, text: string) =>
  fireEvent.changeText(await screen.findByTestId(testID), text);
const inside = async (testID: string) => within(await screen.findByTestId(testID));
const confirm = async (name: string, sheet = "milestone-ask") =>
  fireEvent.press((await inside(sheet)).getByRole("button", { name }));

/** Shows one milestone of a wedding that has it alone. */
async function show(milestone: PaymentMilestone, me: MeResponse = weddingsMe(["FA"])) {
  const api = paymentsApi(me, { milestones: [milestone] });
  await renderWithApi(pageOf(milestone), api.fetch);
  await screen.findByTestId("milestone-status");
  return api;
}

const PART_PAID: PaymentMilestone = {
  ...ASKED,
  received: rupees(500_000),
  invoice: { ...INVOICE, status: "partially_paid" },
  payments: [FIRST_PAYMENT],
};

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
  mockReplace.mockClear();
  jest.mocked(pickFile).mockReset();
});

describe("what the family pays", () => {
  it("is written down with the bank's reference, for all that is left unless said otherwise", async () => {
    const api = await show(PART_PAID);
    await press("milestone-receive");
    expect(await screen.findByTestId("paid-amount")).toHaveDisplayValue("500000");
    await press("receive-sheet-save");
    expect((await screen.findAllByText(/Enter the reference/)).length).toBeGreaterThan(0);
    expect(written(api)).toEqual([]);
    await type("paid-reference", "NEFT SAMPLE 9");
    await press("receive-sheet-save");
    expect(await screen.findByText("The payment is written down")).toBeOnTheScreen();
    expect(written(api)).toEqual([
      expect.objectContaining({
        method: "POST",
        path: `${milestoneAt(PART_PAID)}/received`,
        body: {
          amount: rupees(500_000),
          paidOn: "2026-11-06",
          method: "bank_transfer",
          reference: "NEFT SAMPLE 9",
        },
      }),
    ]);
  });

  it("can be more than is owed, which the sheet says before it is saved", async () => {
    await show(ASKED);
    await press("milestone-receive");
    expect(screen.queryByText("That’s more than is owed")).toBeNull();
    await type("paid-amount", "11,00,000");
    expect(await screen.findByText("That’s more than is owed")).toBeOnTheScreen();
  });

  it("is given back in part, never more than is left of it", async () => {
    const paid: PaymentMilestone = { ...HELD, payments: [WITH_REFUND] };
    const api = await show(paid);
    await press(`money-${FIRST_PAYMENT.id}-back`);
    expect(await screen.findByTestId("paid-amount")).toHaveDisplayValue("450000");
    await type("paid-amount", "460000");
    await type("paid-reference", "NEFT SAMPLE 10");
    await press("give-back-sheet-save");
    expect((await screen.findAllByText(/That is more than is left of it/)).length).toBeGreaterThan(
      0,
    );
    await type("paid-amount", "450000");
    await press("give-back-sheet-save");
    await waitFor(() =>
      expect(written(api)[0]).toMatchObject({
        path: `${PAYMENTS}/received/${FIRST_PAYMENT.id}/refunds`,
        body: { amount: rupees(450_000), reference: "NEFT SAMPLE 10" },
      }),
    );
  });

  it("is taken off when written by mistake: what was given back first, then the payment", async () => {
    const paid: PaymentMilestone = { ...HELD, payments: [WITH_REFUND] };
    const api = await show(paid);
    expect(screen.queryByTestId(`money-${FIRST_PAYMENT.id}-off`)).toBeNull();
    await press(`money-${GIVEN_BACK.id}-off`);
    expect(await screen.findByText("Take off ₹50,000?")).toBeOnTheScreen();
    await confirm("Take it off", "take-off-sheet");
    await waitFor(() =>
      expect(written(api)[0]).toMatchObject({
        method: "DELETE",
        path: `${PAYMENTS}/received/${GIVEN_BACK.id}`,
      }),
    );
  });

  it("only reads to someone who does not keep it", async () => {
    await show({ ...HELD, payments: [WITH_REFUND] }, onBothWeddings());
    expect(screen.getByText("Given back: ₹50,000 on 3 November 2026")).toBeOnTheScreen();
    for (const verb of [`${FIRST_PAYMENT.id}-back`, `${GIVEN_BACK.id}-off`]) {
      expect(screen.queryByTestId(`money-${verb}`)).toBeNull();
    }
  });
});

describe("its invoice (TW-81)", () => {
  const pdf = (sizeBytes: number) => ({
    file: new Blob(["%PDF-1.4"], { type: "application/pdf" }),
    mimeType: "application/pdf",
    sizeBytes,
    name: "invoice.pdf",
  });

  it("is copied from the accounts software, for what the milestone asks", async () => {
    const api = await show(PLANNED);
    await press("milestone-invoice");
    expect(await screen.findByTestId("invoice-amount")).toHaveDisplayValue("300000");
    await type("invoice-number", "SAMPLE/26-27/020");
    await press("invoice-save");
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({
          method: "POST",
          path: `${milestoneAt(PLANNED)}/invoices`,
          body: {
            number: "SAMPLE/26-27/020",
            issueDate: "2026-11-06",
            dueDate: "2027-01-10",
            amount: rupees(300_000),
            internalNotes: null,
          },
        }),
      ]),
    );
  });

  it("stands as it was printed once the family has it; only the notes change", async () => {
    const api = await show(ASKED);
    await press("invoice-edit");
    expect(await screen.findByTestId("invoice-number")).toBeDisabled();
    expect(screen.getByTestId("invoice-amount")).toBeDisabled();
    await type("invoice-notes", "They asked for a copy.");
    await press("invoice-save");
    await waitFor(() =>
      expect(written(api)[0]).toMatchObject({
        method: "PATCH",
        path: `${PAYMENTS}/invoices/${INVOICE.id}`,
        body: { internalNotes: "They asked for a copy." },
      }),
    );
  });

  it("gets its file from a browser, and too big a one never leaves it", async () => {
    const milestone: PaymentMilestone = { ...PLANNED, invoice: DRAFT_INVOICE };
    const api = await show(milestone);
    expect(screen.queryByTestId("milestone-send")).toBeNull();
    jest.mocked(pickFile).mockResolvedValueOnce(pdf(21 * 1024 * 1024));
    await press("invoice-file-attach");
    expect(await screen.findByText("This file is over the 20 MB limit")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    jest.mocked(pickFile).mockResolvedValueOnce(pdf(2_048));
    await press("invoice-file-attach");
    expect(await screen.findByText("The invoice is attached")).toBeOnTheScreen();
    expect(written(api)[0]).toMatchObject({
      method: "POST",
      path: `${PAYMENTS}/invoices/${DRAFT_INVOICE.id}/file`,
    });
  });

  it("opens through a link of its own", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await show(ASKED, onBothWeddings());
    await press("invoice-file-open");
    await waitFor(() => expect(open).toHaveBeenCalledWith("http://api.test/documents/links/paper"));
    open.mockRestore();
  });
});

describe("the milestone itself", () => {
  it("changes by what was changed alone", async () => {
    const api = await show(PLANNED);
    await press("milestone-edit");
    await type("milestone-name", "Once the décor is agreed");
    await press("milestone-sheet-save");
    await waitFor(() =>
      expect(written(api)[0]).toMatchObject({
        method: "PATCH",
        path: milestoneAt(PLANNED),
        body: { name: "Once the décor is agreed" },
      }),
    );
  });

  it("keeps its amount and its day while the family has its invoice", async () => {
    await show(ASKED);
    await press("milestone-edit");
    expect(await screen.findByText("The family has its invoice")).toBeOnTheScreen();
    expect(screen.getByTestId("milestone-amount")).toBeDisabled();
    expect(screen.getByTestId("milestone-name")).toBeEnabled();
  });
});
