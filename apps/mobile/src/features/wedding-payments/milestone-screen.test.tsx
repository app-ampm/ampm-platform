import type { MeResponse, PaymentMilestone } from "@ampm/core";
import { pickFile } from "@ampm/ui";
import type * as UiModule from "@ampm/ui";

import { failure, ok } from "../../test/api";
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
  HELD,
  INVOICE,
  milestoneAt,
  PAPER,
  PAYMENTS,
  paymentsApi,
  paymentsOf,
  PLANNED,
  REST,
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
  await screen.findByTestId("fact-standing");
  return api;
}

const READY: PaymentMilestone = { ...PLANNED, invoice: { ...DRAFT_INVOICE, file: PAPER } };
const PART_PAID: PaymentMilestone = {
  ...ASKED,
  received: rupees(500_000),
  invoice: { ...INVOICE, status: "partially_paid" },
  payments: [FIRST_PAYMENT],
};
/** Paid with its invoice, and paid while its invoice still waits to be sent. */
const SETTLED: PaymentMilestone = { ...HELD, invoice: { ...INVOICE, status: "paid" } };
const PAID_READY: PaymentMilestone = {
  ...HELD,
  invoice: { ...DRAFT_INVOICE, amount: HELD.amount ?? rupees(0), file: PAPER },
};

const STEPS = ["send", "invoice", "receive", "remind", "restore", "edit", "waive", "remove"];
const BUTTONS: readonly (readonly [string, string])[] = [
  ...STEPS.map((step) => [step, `milestone-${step}`] as const),
  ["change", "invoice-edit"],
  ["cancel", "invoice-cancel"],
];
/** Which of the page's buttons there are, in the order they stand. */
const buttons = (): readonly string[] =>
  BUTTONS.filter(([, testID]) => screen.queryByTestId(testID) !== null).map(([step]) => step);

beforeEach(() => {
  setToday(TODAY);
  mockWindow.width = 1440;
  mockPush.mockClear();
  mockReplace.mockClear();
  jest.mocked(pickFile).mockReset();
});

describe("one milestone (TW-82, D-325)", () => {
  it.each([1440, 390])("shows how much, its invoice and what came, at %i wide", async (width) => {
    mockWindow.width = width;
    await renderWithApi(pageOf(ASKED), paymentsApi(weddingsMe(["SA"])).fetch);
    expect(await screen.findByRole("header", { name: "₹10,00,000" })).toBeOnTheScreen();
    expect(screen.getByRole("header", { name: ASKED.name })).toBeOnTheScreen();
    expect(screen.getByText("Milestone 2 of 3")).toBeOnTheScreen();
    expect(screen.getByText("₹10,00,000 is owed by 1 December 2026.")).toBeOnTheScreen();
    const invoice = await inside("milestone-paper");
    expect(invoice.getByText(INVOICE.number)).toBeOnTheScreen();
    for (const fact of ["From: 2 November 2026", "Due: 1 December 2026", "Sent: 2 November 2026"]) {
      expect(invoice.getByLabelText(fact)).toBeOnTheScreen();
    }
    expect((await inside("milestone-money")).getByText("Nothing yet.")).toBeOnTheScreen();
  });

  it("keeps the notes on its invoice in the panel no client sees", async () => {
    await show(ASKED);
    const notes = await inside("milestone-notes");
    expect(notes.getByText("Only the team sees this")).toBeOnTheScreen();
    expect(notes.getByText("Agreed on the phone.")).toBeOnTheScreen();
  });

  it("says it is not here for one that was taken off", async () => {
    await renderWithApi(pageOf(PLANNED), paymentsApi(weddingsMe(["FA"])).fetch);
    expect(await screen.findByText("This milestone isn’t here")).toBeOnTheScreen();
  });

  it("offers to try again when it can't be read", async () => {
    let isDown = true;
    const routes = {
      [PAYMENTS]: () => (isDown ? failure("internal", 500) : ok(paymentsOf([ASKED]))),
    };
    await renderWithApi(pageOf(ASKED), paymentsApi(weddingsMe(["FA"]), { routes }).fetch);
    const again = await screen.findByRole("button", { name: "Try again" });
    isDown = false;
    await fireEvent.press(again);
    expect(await screen.findByRole("header", { name: "₹10,00,000" })).toBeOnTheScreen();
  });
});

describe("what may be done about it (permission-matrix §5.7 and §7)", () => {
  const FA = weddingsMe(["FA"]);
  const TOLD: PaymentMilestone = { ...ASKED, remindedAt: TODAY };
  const LET_GO: PaymentMilestone = { ...PLANNED, status: "waived", waiveReason: "A gift" };
  it.each<[string, MeResponse, PaymentMilestone, readonly string[]]>([
    [
      "Finance, one with no invoice yet",
      FA,
      PLANNED,
      ["invoice", "receive", "edit", "waive", "remove"],
    ],
    ["Finance, one with no amount", FA, REST, ["invoice", "edit", "waive", "remove"]],
    [
      "Finance, a draft with its file",
      FA,
      READY,
      ["send", "receive", "edit", "waive", "change", "cancel"],
    ],
    [
      "Finance, one the family has",
      FA,
      ASKED,
      ["receive", "remind", "edit", "waive", "change", "cancel"],
    ],
    [
      "Finance, one the family heard of today",
      FA,
      TOLD,
      ["receive", "edit", "waive", "change", "cancel"],
    ],
    [
      "Finance, one that is part paid",
      FA,
      PART_PAID,
      ["receive", "remind", "edit", "waive", "change"],
    ],
    ["Finance, one that is paid", FA, SETTLED, ["edit", "change"]],
    ["Finance, one that was paid before its invoice", FA, HELD, ["invoice", "edit"]],
    [
      "Finance, a paid one whose invoice has its file",
      FA,
      PAID_READY,
      ["send", "edit", "change", "cancel"],
    ],
    ["Finance, one that was let go", FA, LET_GO, ["restore"]],
    [
      "the Super Admin, one with no invoice yet",
      weddingsMe(["SA"]),
      PLANNED,
      ["invoice", "receive", "edit", "waive", "remove"],
    ],
    ["the Project Manager", onBothWeddings(), PLANNED, []],
    ["the Project Manager, one that was paid before its invoice", onBothWeddings(), HELD, []],
    ["Sales", weddingsMe(["SM"]), ASKED, []],
  ])("%s", async (_who, me, milestone, expected) => {
    await show(milestone, me);
    expect(buttons()).toEqual(expected);
  });
});

describe("each step is asked about first", () => {
  it.each<[string, PaymentMilestone, string, string, string, string]>([
    [
      "sends the invoice",
      READY,
      "milestone-send",
      "Send it",
      `${PAYMENTS}/invoices/${DRAFT_INVOICE.id}/send`,
      "The family has the invoice",
    ],
    [
      "reminds the family",
      ASKED,
      "milestone-remind",
      "Remind them",
      `${milestoneAt(ASKED)}/remind`,
      "The family is reminded",
    ],
    [
      "takes one up again",
      { ...PLANNED, status: "waived" },
      "milestone-restore",
      "Take it up again",
      `${milestoneAt(PLANNED)}/restore`,
      `${PLANNED.name} is back`,
    ],
  ])("%s", async (_what, milestone, button, yes, path, said) => {
    const api = await show(milestone);
    await press(button);
    expect(written(api)).toEqual([]);
    await confirm(yes);
    expect(await screen.findByText(said)).toBeOnTheScreen();
    expect(written(api)).toEqual([expect.objectContaining({ method: "POST", path })]);
  });

  it("writes down the invoice of one that was paid before it", async () => {
    const api = await show(HELD);
    expect(screen.getByText("All of it has come. It has no invoice yet.")).toBeOnTheScreen();
    await press("milestone-invoice");
    await type("invoice-number", "SAMPLE/26-27/016");
    await press("invoice-due-open");
    await fireEvent.press(await screen.findByRole("button", { name: "Friday 20 November 2026" }));
    await press("invoice-save");
    await waitFor(() =>
      expect(written(api)[0]).toMatchObject({
        method: "POST",
        path: `${milestoneAt(HELD)}/invoices`,
        body: { number: "SAMPLE/26-27/016", amount: rupees(500_000), dueDate: "2026-11-20" },
      }),
    );
  });

  it("says before it sends one what of it has come already", async () => {
    await show(PAID_READY);
    await press("milestone-send");
    const sheet = await inside("milestone-ask");
    expect(sheet.getByText(/All of it has come, so they’re asked for nothing\./)).toBeOnTheScreen();
  });

  it("lets one go only with a reason, and says what goes with it", async () => {
    const api = await show(ASKED);
    await press("milestone-waive");
    const sheet = await inside("milestone-ask");
    expect(
      sheet.getByText(
        "Nothing more is owed on it. Its invoice is cancelled with it. AMPM doesn’t tell the family by itself, so tell them.",
      ),
    ).toBeOnTheScreen();
    await confirm("Let it go");
    expect(await screen.findByText("Say why")).toBeOnTheScreen();
    expect(written(api)).toEqual([]);
    await type("milestone-ask-reason", " A gift to them ");
    await confirm("Let it go");
    await waitFor(() =>
      expect(written(api)).toEqual([
        expect.objectContaining({
          path: `${milestoneAt(ASKED)}/waive`,
          body: { reason: "A gift to them" },
        }),
      ]),
    );
  });

  it("cancels an invoice with a reason, and says to tell the family", async () => {
    const api = await show(ASKED);
    await press("invoice-cancel");
    expect(await screen.findByText(/It leaves the family’s page/)).toBeOnTheScreen();
    await type("milestone-ask-reason", "The amount was wrong");
    await confirm("Cancel the invoice");
    await waitFor(() =>
      expect(written(api)[0]).toMatchObject({
        path: `${PAYMENTS}/invoices/${INVOICE.id}/cancel`,
        body: { reason: "The amount was wrong" },
      }),
    );
  });

  it("goes back to the payments once one is taken off, since its page is gone", async () => {
    const api = await show(PLANNED);
    await press("milestone-remove");
    await confirm("Take it off");
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    expect(written(api)[0]).toMatchObject({ method: "DELETE", path: milestoneAt(PLANNED) });
  });

  it("says why the server refused, and leaves the question open", async () => {
    const routes = {
      [`${milestoneAt(ASKED)}/remind`]: () =>
        failure("conflict", 409, "The family was told about it today."),
    };
    const api = paymentsApi(weddingsMe(["FA"]), { milestones: [ASKED], routes });
    await renderWithApi(pageOf(ASKED), api.fetch);
    await press("milestone-remind");
    await confirm("Remind them");
    expect(await screen.findByText("The family was told about it today.")).toBeOnTheScreen();
    expect(screen.getByTestId("milestone-ask")).toBeOnTheScreen();
  });
});
