import { Text } from "@ampm/ui";

import { renderWithApi } from "../../test/api";
import { fireEvent, screen } from "../../test/render";
import { onWedding, OWN_WEDDING } from "../own-weddings/own-weddings.fixtures";
import { usePlanNeeded } from "../hotels/use-plan-needed";
import { jsonResponse, ME_LOCKED, portalApi, WEDDING } from "./portal.fixtures";
import type * as RouterStub from "./portal.test-router";
import { PlanScreen } from "./plan-screen";

/* The first plan for a client whose home is their wedding (D-315): it is bought on the plan's own page. */

const mockPush = jest.fn();
jest.mock("expo-router", () =>
  jest.requireActual<typeof RouterStub>("./portal.test-router").expoRouterStub({
    push: (href) => mockPush(href),
    dismissTo: (href) => mockPush(href),
    replace: jest.fn(),
    back: jest.fn(),
  }),
);

const WEDDINGS = {
  "GET /projects/weddings": () => jsonResponse({ data: { items: [OWN_WEDDING] } }),
};
const NEEDED = { title: "Your plan isn’t active yet", description: "Choose one." };

function SeePlans() {
  const { action } = usePlanNeeded(NEEDED);
  return action ? <Text onPress={action.onPress}>{action.label}</Text> : null;
}

beforeEach(() => mockPush.mockClear());

describe("the plan's page before the first payment", () => {
  it("sells the plan to a client whose home is their wedding", async () => {
    await renderWithApi(<PlanScreen />, portalApi(onWedding(ME_LOCKED), WEDDINGS));
    expect(await screen.findByRole("header", { name: "See every hotel" })).toBeOnTheScreen();
    expect(await screen.findByText("₹50,000")).toBeOnTheScreen();
    expect(screen.queryByTestId("plan-none")).toBeNull();
  });

  it("asks for their details first", async () => {
    const api = portalApi(onWedding(ME_LOCKED), {
      ...WEDDINGS,
      "GET /crm/portal/wedding": () => jsonResponse({ data: { ...WEDDING, confirmedAt: null } }),
    });
    await renderWithApi(<PlanScreen />, api);
    expect(await screen.findByText("Continue to payment")).toBeOnTheScreen();
    expect(screen.queryByText("₹50,000")).toBeNull();
  });

  it("sends everyone else to their home, where it is sold", async () => {
    await renderWithApi(<PlanScreen />, portalApi(ME_LOCKED));
    expect(await screen.findByTestId("plan-none")).toBeOnTheScreen();
    expect(screen.queryByTestId("plan-from-wedding")).toBeNull();
  });
});

describe("See plans, from a page a plan opens", () => {
  it.each([
    ["the plan's page for a client with a wedding home", onWedding(ME_LOCKED), "/portal/plan"],
    ["the home for anyone else", ME_LOCKED, "/portal"],
  ])("goes to %s", async (_, me, href) => {
    await renderWithApi(<SeePlans />, portalApi(me, WEDDINGS));
    await screen.findByText("See plans");
    await new Promise((resolve) => setTimeout(resolve, 50));
    await fireEvent.press(screen.getByText("See plans"));
    expect(mockPush).toHaveBeenCalledWith(href);
  });
});
