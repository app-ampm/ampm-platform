import type { ClientWeddingView, MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import type * as RouterStub from "./portal.test-router";

import { screen } from "../../test/render";
import { ENQUIRY, HOTEL } from "../consultancy/consultancy.fixtures";
import { jsonResponse, ME_LOCKED, ME_SUBSCRIBER, portalApi, renderPortal } from "./portal.fixtures";

/* The client's home while a wedding of theirs is on hold (D-307). */

jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("./portal.test-router").expoRouterStub({
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);

const WEDDING: ClientWeddingView = {
  id: "018f0000-0000-7000-8000-0000000e0001",
  name: "Ananya & Kabir",
  status: "on_hold",
  holdMessage: "Back after the holidays.",
};
const onWedding = (me: MeResponse): MeResponse => ({
  ...me,
  features: ["weddings"],
  entitlements: { ...me.entitlements, modules: [...me.entitlements.modules, "wedding_workspace"] },
});
const data = (value: unknown) => () => jsonResponse({ data: value });
const show = (me: MeResponse, ...weddings: ClientWeddingView[]) =>
  renderPortal(
    portalApi(me, {
      "GET /projects/weddings": data({ items: weddings }),
      "GET /consultancy/enquiries": data({
        items: [{ ...ENQUIRY, projectId: WEDDING.id }],
        nextCursor: null,
      }),
      [`GET /hotels/${HOTEL.id}`]: data(HOTEL),
    }),
  );

beforeEach(() => setAccessToken(null));

describe("the client's home while their wedding is on hold", () => {
  it("opens on what AMPM left them, and asks for no answer", async () => {
    await show(onWedding(ME_SUBSCRIBER), WEDDING);
    expect(await screen.findByText("Your wedding is on hold")).toBeOnTheScreen();
    expect(screen.getByText(/^Back after the holidays\./)).toBeOnTheScreen();
    expect(screen.queryByTestId("next-step")).toBeNull();
    expect(screen.queryByText(/Needs your answer/)).toBeNull();
  });

  it("asks for the answer again once it is under way", async () => {
    await show(onWedding(ME_SUBSCRIBER), { ...WEDDING, status: "planning", holdMessage: null });
    expect(await screen.findByText(/Needs your answer/)).toBeOnTheScreen();
    expect(screen.queryByTestId("wedding-stop")).toBeNull();
  });

  it("says it to a client with no plan of their own too, naming the one of two that is held", async () => {
    const other = { ...WEDDING, id: ENQUIRY.id, name: "Meera & Dev", status: "planning" as const };
    await show(onWedding(ME_LOCKED), WEDDING, other);
    expect(await screen.findByText("Ananya & Kabir is on hold")).toBeOnTheScreen();
  });
});
