import { WEDDING_DAY_FEATURE, WEDDINGS_FEATURE, type MeResponse } from "@ampm/core";

import { setAccessToken } from "@/lib/session";

import { screen } from "../../test/render";
import {
  ENDED_PLAN,
  failure,
  jsonResponse,
  ME_ENDED,
  ME_LOCKED,
  ME_SUBSCRIBER,
  portalApi,
  renderPortal,
  type Handler,
} from "../portal/portal.fixtures";
import type * as RouterStub from "../portal/portal.test-router";

/* Where a family's wedding went, on whichever home they have after it (AC-15.7, D-429). */

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest
    .requireActual<typeof RouterStub>("../portal/portal.test-router")
    .expoRouterStub({ push: (href) => mockPush(href), replace: jest.fn(), back: jest.fn() }),
);

const PAST = {
  id: "0192f1a0-0000-7000-8000-0000000a0001",
  name: "Rhea & Aarav",
  readUntil: "2027-05-20",
};
const SAID =
  "You could open your wedding here until 20 May 2027. AMPM still has all of it, so ask us for anything you need.";

const dayOn = (me: MeResponse): MeResponse => ({
  ...me,
  features: [WEDDINGS_FEATURE, WEDDING_DAY_FEATURE],
});
const past =
  (...items: (typeof PAST)[]): Handler =>
  () =>
    jsonResponse({ data: { items } });

// The chat is a signed-in client's.
beforeEach(() => setAccessToken("signed-in-token"));
afterEach(() => setAccessToken(null));

describe("a wedding its family can't open any more", () => {
  it.each([
    ["before any plan", ME_LOCKED, {}],
    ["with a plan", ME_SUBSCRIBER, {}],
    [
      "once the plan is over",
      ME_ENDED,
      { "GET /crm/portal/plan": () => jsonResponse({ data: ENDED_PLAN }) },
    ],
  ])("is named on their home %s, with the way to ask for it", async (_home, me, routes) => {
    const handlers = { "GET /projects/past-weddings": past(PAST), ...routes };
    await renderPortal(portalApi(dayOn(me), handlers));
    expect(await screen.findByTestId("past-weddings")).toBeOnTheScreen();
    expect(screen.getByText("Rhea & Aarav")).toBeOnTheScreen();
    expect(screen.getByText(SAID)).toBeOnTheScreen();
    expect(screen.getByText("Ask AMPM for something of it")).toBeOnTheScreen();
  });

  it("leaves the home alone where there is none, or it can't be read", async () => {
    await renderPortal(portalApi(dayOn(ME_LOCKED), { "GET /projects/past-weddings": past() }));
    expect(await screen.findByText(/^Open every hotel/)).toBeOnTheScreen();
    expect(screen.queryByTestId("past-weddings")).toBeNull();
    await screen.unmount();
    const down: Handler = () => failure("internal", 500);
    await renderPortal(portalApi(dayOn(ME_LOCKED), { "GET /projects/past-weddings": down }));
    expect(await screen.findByText(/^Open every hotel/)).toBeOnTheScreen();
    expect(screen.queryByTestId("past-weddings")).toBeNull();
  });
});
