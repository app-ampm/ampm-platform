import { onlineManager } from "@tanstack/react-query";
import { Linking } from "react-native";

import type { FamilyMilestone, MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { failure, renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { act, fireEvent, screen, waitFor, within } from "../../test/render";
import { jsonResponse, ME_LOCKED, ME_SUBSCRIBER, portalApi } from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";
import { WeddingPaymentScreen } from "../portal/wedding-payment-screen";
import { LATER, PAID_PART, PAY_TO, pageOf, TO_PAY } from "./family-payment.fixtures";
import { onWedding, OWN_WEDDING } from "./own-weddings.fixtures";

/* One payment for the family's own wedding, which every notice about it opens (CP-25, D-325). */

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

const AT = `/projects/payment-milestones/${TO_PAY.id}`;

async function show(
  answer: FamilyMilestone | Response,
  me: MeResponse = onWedding(ME_SUBSCRIBER),
): Promise<readonly string[]> {
  const asked: string[] = [];
  const api = portalApi(me, {
    "GET /projects/weddings": () => jsonResponse({ data: { items: [OWN_WEDDING] } }),
    [`GET ${AT}`]: () =>
      answer instanceof Response ? answer : jsonResponse({ data: pageOf(answer) }),
    [`POST ${AT}/invoice/link`]: () =>
      jsonResponse({
        data: { url: "/documents/links/paper", expiresAt: "2026-12-22T06:45:00.000Z" },
      }),
  });
  await renderWithApi(<WeddingPaymentScreen milestoneId={TO_PAY.id} />, (input, init) => {
    asked.push(new URL(String(input)).pathname);
    return api(input, init);
  });
  return asked;
}
const inside = async (testID: string) => within(await screen.findByTestId(testID));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
});

describe("one payment for their wedding", () => {
  it.each([390, 1280])("says how much is left, by when and how to pay, at %i", async (width) => {
    mockWindow.width = width;
    await show(TO_PAY);
    expect(await screen.findByRole("header", { name: "Pay ₹6,50,000" })).toBeOnTheScreen();
    expect(
      screen.getByText("Before the invitations go. Payment 2 of 3, by 4 January"),
    ).toBeOnTheScreen();
    expect(screen.getByText(/^₹3,50,000 has come so far\. Please pay the rest/)).toBeOnTheScreen();
    const invoice = await inside("payment-invoice");
    expect(invoice.getByText("SAMPLE/26-27/014")).toBeOnTheScreen();
    expect((await inside("payment-pay-to")).getByText("AMPM-2026-001")).toBeOnTheScreen();
    const receipts = await inside("payment-receipts");
    expect(receipts.getByText("₹4,00,000")).toBeOnTheScreen();
    expect(receipts.getByText("AMPM gave back ₹50,000 of it.")).toBeOnTheScreen();
  });

  it("says where to pay, for as long as it waits (D-326)", async () => {
    await show(jsonResponse({ data: pageOf(TO_PAY, PAY_TO) }));
    const payTo = await inside("payment-pay-to");
    for (const words of ["AMPM Sample Account", "Sample Bank", "000000000000", "SMPL0000000"]) {
      expect(payTo.getByText(words)).toBeOnTheScreen();
    }
    expect(payTo.getByText("AMPM-2026-001")).toBeOnTheScreen();
    expect(payTo.queryByText(/Ask AMPM for its account number/)).toBeNull();
  });

  it("tells them to ask for the account until AMPM has filled it in", async () => {
    await show(TO_PAY);
    const payTo = await inside("payment-pay-to");
    expect(payTo.getByText(/Ask AMPM for its account number/)).toBeOnTheScreen();
    expect(payTo.queryByText("IFSC")).toBeNull();
  });

  it("offers to say it is paid, until they have", async () => {
    await show(TO_PAY);
    expect(await screen.findByTestId("payment-say-paid")).toBeOnTheScreen();
    await screen.unmount();
    await show({ ...TO_PAY, saidPaidAt: "2026-12-21T06:30:00.000Z" });
    expect(await screen.findByText(/You told AMPM on 21 December 2026/)).toBeOnTheScreen();
    expect(screen.queryByTestId("payment-say-paid")).toBeNull();
  });

  it("opens its invoice through a link of its own", async () => {
    const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    await show(TO_PAY);
    await fireEvent.press(await screen.findByTestId("payment-invoice-open"));
    await waitFor(() => expect(open).toHaveBeenCalledWith("http://api.test/documents/links/paper"));
    open.mockRestore();
  });

  it("asks for nothing before there is an invoice", async () => {
    await show(LATER);
    expect(await screen.findByRole("header", { name: LATER.name })).toBeOnTheScreen();
    expect(screen.getByText("Not known yet")).toBeOnTheScreen();
    expect(screen.queryByTestId("payment-invoice")).toBeNull();
    expect(screen.queryByTestId("payment-receipts")).toBeNull();
  });

  it("isn't said to be paid without a signal (D-417)", async () => {
    await show(TO_PAY);
    expect(await screen.findByRole("button", { name: "I’ve paid" })).toBeEnabled();
    await act(async () => onlineManager.setOnline(false));
    expect(screen.getByRole("button", { name: "Saying it’s paid needs a signal" })).toBeDisabled();
    await act(async () => onlineManager.setOnline(true));
  });

  it("thanks them once it is paid, and tells them no more how to pay", async () => {
    await show({ ...TO_PAY, status: "paid", received: { minor: 100_000_000, currency: "INR" } });
    expect(await screen.findByText("All of it is paid. Thank you.")).toBeOnTheScreen();
    expect(screen.getByTestId("payment-invoice")).toBeOnTheScreen();
    expect(screen.queryByText("AMPM-2026-001")).toBeNull();
  });

  it.each([390, 1280])(
    "has the invoice of one they paid before it came, and asks for nothing, at %i",
    async (width) => {
      mockWindow.width = width;
      const { invoice } = TO_PAY;
      const amount = PAID_PART.amount ?? PAID_PART.received;
      await show({ ...PAID_PART, id: TO_PAY.id, invoice: invoice && { ...invoice, amount } });
      expect(await screen.findByRole("header", { name: "To hold your dates" })).toBeOnTheScreen();
      expect(screen.getByText("All of it is paid. Thank you.")).toBeOnTheScreen();
      expect((await inside("payment-invoice")).getByText("₹5,00,000")).toBeOnTheScreen();
      expect(screen.getByTestId("payment-invoice-open")).toBeEnabled();
      expect(screen.queryByTestId("payment-say-paid")).toBeNull();
      expect(screen.queryByTestId("payment-pay-to")).toBeNull();
      expect(screen.queryByText(/^Pay ₹/)).toBeNull();
    },
  );

  it("reads the same for one that is not there and one of another family", async () => {
    await show(failure("not_found", 404));
    expect(await screen.findByText("This payment isn’t here")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("button", { name: "See your wedding" }));
    expect(mockReplace).toHaveBeenCalledWith("/portal/wedding");
  });

  it("is not asked for by someone with no wedding with AMPM", async () => {
    const asked = await show(TO_PAY, ME_LOCKED);
    await waitFor(() => expect(asked).toContain("/me"));
    expect(screen.queryByTestId("payment-standing")).toBeNull();
    expect(asked).not.toContain(AT);
  });
});
