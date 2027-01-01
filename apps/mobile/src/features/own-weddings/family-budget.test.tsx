import type { ClientBudget, FamilyPayments, MeResponse } from "@ampm/core";
import { Linking } from "react-native";

import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  jsonResponse,
  ME_LOCKED,
  ME_SUBSCRIBER,
  portalApi,
  type Handler,
} from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingScreen } from "../portal/wedding-screen";
import { ASKED, BUDGET, budgetOf, PALACE_LINE } from "./family-budget.fixtures";
import { pageOf, PAYMENTS, TO_PAY } from "./family-payment.fixtures";
import { onWedding, OWN_WEDDING } from "./own-weddings.fixtures";

/* The family's budget (CP-24, D-326): what is paid and due, where the money goes, and each payment. */

const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("../portal/portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: (href) => mockReplace(href),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const AT = `/projects/weddings/${OWN_WEDDING.id}`;
const data = (value: unknown) => () => jsonResponse({ data: value });
const SAID_AT = "2026-12-22T06:30:00.000Z";

interface Given {
  readonly budget?: ClientBudget;
  readonly payments?: FamilyPayments;
  readonly me?: MeResponse;
  readonly features?: string[] | undefined;
  readonly extra?: Readonly<Record<string, Handler>>;
}

function show(given: Given = {}) {
  const { budget = BUDGET, payments = PAYMENTS, me = ME_SUBSCRIBER, features, extra } = given;
  const api = portalApi(onWedding(me, features), {
    "GET /projects/weddings": data({ items: [OWN_WEDDING] }),
    [`GET ${AT}/budget`]: data(budget),
    [`GET ${AT}/payments`]: data(payments),
    ...extra,
  });
  return renderWithApi(<WeddingScreen section="budget" />, api);
}
const inside = async (testID: string) => within(await screen.findByTestId(testID));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday(SAID_AT);
  mockWindow.width = 390;
  mockPush.mockClear();
  mockReplace.mockClear();
});

describe("the family's budget", () => {
  it.each([390, 1280])("says what is paid, what is due and what is open, at %i", async (width) => {
    mockWindow.width = width;
    await show();
    expect(await screen.findByLabelText("Paid, ₹8,50,000")).toBeOnTheScreen();
    expect(screen.getByLabelText("Due by 4 January, ₹6,50,000")).toBeOnTheScreen();
    expect(screen.getByLabelText("Not decided, ₹3,90,000")).toBeOnTheScreen();
    const waiting = await inside("budget-waiting-payment");
    expect(waiting.getByRole("header", { name: "Pay ₹6,50,000 by 4 January" })).toBeOnTheScreen();
    expect(waiting.getByText(/payment 2 of 3\. The invoice is ready\./)).toBeOnTheScreen();
    expect(waiting.getByText("AMPM-2026-001")).toBeOnTheScreen();
    await fireEvent.press(waiting.getByRole("link", { name: "See how to pay" }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/payments/[milestoneId]",
      params: { milestoneId: TO_PAY.id },
    });
  });

  it("is a floor plan too where there is room for one, over the same amounts as a list", async () => {
    mockWindow.width = 1280;
    await show();
    expect(await screen.findByText("As a floor plan")).toBeOnTheScreen();
    expect(screen.getByTestId("budget-plan", { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.getByTestId("budget-categories")).toBeOnTheScreen();
  });

  it("has the list alone on a phone", async () => {
    await show();
    expect(await screen.findByTestId("budget-categories")).toBeOnTheScreen();
    expect(screen.queryByText("As a floor plan")).toBeNull();
  });

  it("opens a category to its lines, and starts with those that wait for an answer", async () => {
    await show();
    const flowers = await screen.findByTestId(`family-line-${ASKED.line.id}`);
    expect(within(flowers).getByText("Needs your answer")).toBeOnTheScreen();
    expect(screen.queryByTestId(`family-line-${PALACE_LINE.id}`)).toBeNull();
    await fireEvent.press(
      screen.getByRole("button", {
        name: "Venue and rooms, ₹38,50,000 approved of ₹40,00,000 planned",
      }),
    );
    const palace = await screen.findByTestId(`family-line-${PALACE_LINE.id}`);
    expect(
      within(palace).getByText("₹38,50,000 approved, of ₹40,00,000 planned"),
    ).toBeOnTheScreen();
    await fireEvent.press(palace);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/budget/[lineId]",
      params: { lineId: PALACE_LINE.id, wedding: OWN_WEDDING.id },
    });
  });

  it("lists every payment with its day, each on a page of its own", async () => {
    await show();
    const payments = await inside("family-payments");
    expect(
      payments.getByLabelText("To hold your dates, ₹5,00,000, Paid 28 October"),
    ).toBeOnTheScreen();
    expect(
      payments.getByLabelText("Once the last bill is in, The rest, No day yet"),
    ).toBeOnTheScreen();
    await fireEvent.press(payments.getByTestId(`family-payment-${TO_PAY.id}`));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/payments/[milestoneId]",
      params: { milestoneId: TO_PAY.id },
    });
  });

  it("leaves AMPM’s plan out where AMPM keeps it to itself (R7)", async () => {
    mockWindow.width = 1280;
    const hidden = budgetOf([PALACE_LINE], { showsPlanned: false });
    await show({ budget: { ...hidden, lines: [{ ...PALACE_LINE, estimate: null }] } });
    expect(await screen.findByText("Where it goes")).toBeOnTheScreen();
    expect(screen.queryByText(/planned/i)).toBeNull();
    expect(screen.queryByText("As a floor plan")).toBeNull();
    expect(screen.queryByText(/Not decided/)).toBeNull();
  });

  it.each([
    ["budget-statement", `POST ${AT}/budget/statement/link`],
    ["payment-get-invoice", `POST /projects/payment-milestones/${TO_PAY.id}/invoice/link`],
  ])("opens a PDF from %s", async (button, route) => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await show({ extra: { [route]: data({ url: "/documents/links/paper", expiresAt: SAID_AT }) } });
    await fireEvent.press(await screen.findByTestId(button));
    await waitFor(() => expect(open).toHaveBeenCalledWith("http://api.test/documents/links/paper"));
    open.mockRestore();
  });

  const CLOSING = `${AT}/closing-statement`;
  const over = (isReady: boolean, status = "closure") => ({
    features: ["weddings", "wedding_day"],
    extra: {
      "GET /projects/weddings": data({ items: [{ ...OWN_WEDDING, status }] }),
      [`GET ${CLOSING}`]: data({ isReady }),
      [`POST ${CLOSING}/link`]: data({ url: "/documents/links/end", expiresAt: SAID_AT }),
    },
  });

  it("has a closing statement once AMPM settled the account (D-426)", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await show(over(true));
    expect(await screen.findByText("Your closing statement is ready")).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("closing-statement-open"));
    await waitFor(() => expect(open).toHaveBeenCalledWith("http://api.test/documents/links/end"));
    open.mockRestore();
  });

  it.each([
    ["while its account isn’t settled", over(false)],
    ["before the wedding is over", over(true, "live")],
    ["while the wedding day is switched off", { ...over(true), features: undefined }],
  ])("says nothing of one %s", async (_when, given) => {
    await show(given);
    await inside("family-budget");
    expect(screen.queryByTestId("closing-statement")).toBeNull();
  });

  it("asks AMPM about it with a request of its own", async () => {
    await show();
    await fireEvent.press(await screen.findByTestId("budget-ask"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/requests/new",
      params: { wedding: OWN_WEDDING.id, kind: "question" },
    });
  });
});

describe("telling AMPM it is paid (D-326)", () => {
  it("asks once, tells AMPM, and then says that AMPM is looking", async () => {
    const said = { ...TO_PAY, saidPaidAt: SAID_AT };
    let isSaid = false;
    await show({
      extra: {
        [`POST /projects/payment-milestones/${TO_PAY.id}/said-paid`]: () => {
          isSaid = true;
          return jsonResponse({ data: pageOf(said) });
        },
        [`GET ${AT}/payments`]: () =>
          jsonResponse({
            data: { ...PAYMENTS, milestones: isSaid ? [said] : PAYMENTS.milestones },
          }),
      },
    });
    await fireEvent.press(await screen.findByTestId("payment-say-paid"));
    expect(isSaid).toBe(false);
    expect(
      screen.getByText(/AMPM looks for ₹6,50,000 in its bank account, with AMPM-2026-001/),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Yes, I’ve paid"));
    expect(
      await screen.findByText(/You told AMPM on 22 December 2026 that it’s paid/),
    ).toBeOnTheScreen();
    expect(screen.getByText("AMPM is checking your payment")).toBeOnTheScreen();
    expect(screen.queryByTestId("payment-say-paid")).toBeNull();
  });

  it("says why when AMPM could not be told", async () => {
    const route = `POST /projects/payment-milestones/${TO_PAY.id}/said-paid`;
    await show({
      extra: { [route]: () => failure("conflict", 409, "Nothing is owed on this now") },
    });
    await fireEvent.press(await screen.findByTestId("payment-say-paid"));
    await fireEvent.press(screen.getByText("Yes, I’ve paid"));
    expect(await screen.findByText("Nothing is owed on this now")).toBeOnTheScreen();
  });
});

describe("a budget with nothing in it, or that can’t be read", () => {
  it("says that it comes, before AMPM shares any of it", async () => {
    await show({ budget: budgetOf([]), payments: { ...PAYMENTS, milestones: [] } });
    expect(await screen.findByTestId("budget-empty")).toBeOnTheScreen();
  });

  it("shows the payments alone while no line is shared", async () => {
    await show({ budget: budgetOf([]) });
    expect(await screen.findByTestId("family-payments")).toBeOnTheScreen();
    expect(screen.queryByTestId("budget-categories")).toBeNull();
  });

  it.each(["budget", "payments"])("offers to try again when the %s can’t be read", async (part) => {
    let isUp = false;
    const value = part === "budget" ? BUDGET : PAYMENTS;
    await show({
      extra: {
        [`GET ${AT}/${part}`]: () =>
          isUp ? jsonResponse({ data: value }) : failure("internal", 500),
      },
    });
    const again = await screen.findByText("Try again");
    isUp = true;
    await fireEvent.press(again);
    expect(await screen.findByTestId("family-budget")).toBeOnTheScreen();
  });

  it("is on the wedding’s own tabs, beside its functions", async () => {
    await show({ me: ME_LOCKED });
    await fireEvent.press(await screen.findByText("Functions"));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: "/portal/wedding",
      params: { wedding: OWN_WEDDING.id },
    });
  });
});
