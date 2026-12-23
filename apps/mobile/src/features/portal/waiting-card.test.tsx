import type { ClientWeddingView, MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import type * as RouterStub from "./portal.test-router";

import { setToday } from "../../test/clock";
import { fireEvent, screen, waitFor, within } from "../../test/render";
import { LUMEN } from "../family-vendors/family-vendors.fixtures";
import { PAYMENTS, TO_PAY } from "../own-weddings/family-payment.fixtures";
import { onWedding, OWN_WEDDING, OWN_WEDDING_DETAIL } from "../own-weddings/own-weddings.fixtures";
import { agreementFixture } from "./agreement.fixtures";
import {
  jsonResponse,
  ME_SUBSCRIBER,
  portalApi,
  renderPortal,
  type Handler,
} from "./portal.fixtures";

/* The home's gold card when nothing waits for their yes or their reply (CP-20, D-344). */

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("./portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);
const mockWindow = { width: 390 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({ width: mockWindow.width, height: 900, scale: 2, fontScale: 1 }),
}));

const list = (items: readonly unknown[]) => () =>
  jsonResponse({ data: { items, nextCursor: null } });
const AT = `GET /projects/weddings/${OWN_WEDDING.id}`;
const INVOICED = { [`${AT}/payments`]: () => jsonResponse({ data: PAYMENTS }) };
const AGREEMENT = { "GET /crm/portal/service-agreements": list([agreementFixture()]) };
const VENDOR = {
  [`${AT}/vendors`]: () => jsonResponse({ data: { items: [LUMEN] } }),
  [`${AT}/vendor-proposals`]: () => jsonResponse({ data: { items: [] } }),
};

const api = (
  me: MeResponse,
  weddings: readonly ClientWeddingView[],
  extra: Readonly<Record<string, Handler>>,
) =>
  portalApi(me, {
    "GET /projects/weddings": () => jsonResponse({ data: { items: weddings } }),
    [AT]: () => jsonResponse({ data: OWN_WEDDING_DETAIL }),
    [`${AT}/functions`]: () => jsonResponse({ data: { items: [] } }),
    [`${AT}/payments`]: () => jsonResponse({ data: { ...PAYMENTS, milestones: [] } }),
    "GET /approvals": list([]),
    "GET /consultancy/enquiries": list([]),
    ...extra,
  });
const onHome = (extra: Readonly<Record<string, Handler>>, wedding = OWN_WEDDING) =>
  renderPortal(api(onWedding(ME_SUBSCRIBER), [wedding], extra));
const step = async () => within(await screen.findByTestId("next-step"));

beforeEach(() => {
  setAccessToken("signed-in-token");
  setToday("2026-12-22T06:30:00.000Z");
  mockWindow.width = 390;
  mockPush.mockClear();
});

describe("what waits for the family on the wedding's home", () => {
  it("is an invoice before an agreement, and opens the payment", async () => {
    await onHome({ ...INVOICED, ...AGREEMENT, ...VENDOR });
    const card = await step();
    await waitFor(() => expect(card.getByText("₹6,50,000 to pay")).toBeOnTheScreen());
    await fireEvent.press(card.getByRole("link", { name: "How to pay it" }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/portal/wedding/payments/[milestoneId]",
      params: { milestoneId: TO_PAY.id },
    });
  });

  it("is an agreement AMPM waits for them to accept", async () => {
    await onHome(AGREEMENT);
    expect((await step()).getByText("Full management")).toBeOnTheScreen();
  });

  it("is a vendor nobody has chosen yet", async () => {
    await onHome(VENDOR);
    expect((await step()).getByText("Choose who takes the photos")).toBeOnTheScreen();
  });

  it("is nothing while the wedding is on hold", async () => {
    await onHome({ ...INVOICED, ...AGREEMENT, ...VENDOR }, { ...OWN_WEDDING, status: "on_hold" });
    expect(await screen.findByText("Your wedding is on hold")).toBeOnTheScreen();
    expect(screen.queryByTestId("next-step")).toBeNull();
  });
});

describe("an agreement before AMPM plans their wedding", () => {
  const ON: MeResponse = { ...ME_SUBSCRIBER, features: ["weddings"] };

  it.each([390, 1440])("is on the home of a client who looks for a hotel, at %i", async (width) => {
    mockWindow.width = width;
    await renderPortal(api(ON, [], AGREEMENT));
    await waitFor(async () =>
      expect((await step()).getByText("Full management")).toBeOnTheScreen(),
    );
    await fireEvent.press((await step()).getByRole("link", { name: "Read the agreement" }));
    expect(mockPush).toHaveBeenCalledWith("/portal/plan");
  });

  it("is not asked about while weddings are switched off", async () => {
    const asked = jest.fn(AGREEMENT["GET /crm/portal/service-agreements"]);
    await renderPortal(api(ME_SUBSCRIBER, [], { "GET /crm/portal/service-agreements": asked }));
    expect(await screen.findByText("Where will it happen?")).toBeOnTheScreen();
    expect(asked).not.toHaveBeenCalled();
    expect(screen.queryByText("Full management")).toBeNull();
  });
});
