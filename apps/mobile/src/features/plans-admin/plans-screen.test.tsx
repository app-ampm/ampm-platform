import type { HotelDemoSetView, MeResponse, PlanAdminView } from "@ampm/core";

import { fireEvent, screen, within } from "../../test/render";
import {
  failure,
  meFixture,
  ok,
  renderWithApi,
  routedFetch,
  type FetchFn,
} from "../admin/admin.test-utils";
import { PlansScreen } from "./plans-screen";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ dismissTo: jest.fn(), replace: jest.fn(), push: mockPush }),
}));

const ON_SALE: PlanAdminView = {
  id: "018f0000-0000-7000-8000-00000000a001",
  planKey: "discovery",
  name: "Hotel Discovery",
  planType: "hotel_discovery",
  billingType: "one_time",
  price: { minor: 5_000_000, currency: "INR" },
  termDays: 30,
  trialDays: null,
  isDemo: false,
  status: "active",
  termsVersion: "2026-11",
  modules: [{ moduleKey: "hotel_discovery", accessLevel: "full" }],
  runningSubscriptions: 3,
  updatedAt: "2026-12-01T10:00:00.000Z",
};

const DRAFT: PlanAdminView = {
  ...ON_SALE,
  id: "018f0000-0000-7000-8000-00000000a002",
  planKey: "gold",
  name: "Gold",
  planType: "package",
  status: "draft",
  termDays: null,
  termsVersion: null,
  runningSubscriptions: 0,
};

const LIST = "/crm/admin/plans";

const DEMO: HotelDemoSetView = {
  hotels: [
    {
      hotelId: "018f0000-0000-7000-8000-00000000b001",
      name: "Lake Palace",
      status: "active",
      destinationId: "018f0000-0000-7000-8000-00000000b002",
      destinationName: "Udaipur",
    },
  ],
  limits: { maxDestinations: 1, maxHotelsPerDestination: 3 },
};

interface Captured {
  readonly posts: { path: string; body: unknown }[];
}

function plansFetch(
  captured: Captured,
  me: MeResponse = meFixture(),
  demo: () => Response = () => ok(DEMO),
): FetchFn {
  const post = (path: string, answer: PlanAdminView) => (init?: RequestInit) => {
    captured.posts.push({ path, body: JSON.parse(String(init?.body ?? "{}")) });
    return ok(answer);
  };
  const plans = (init?: RequestInit) =>
    init?.method === "POST"
      ? post(LIST, { ...DRAFT, id: "018f0000-0000-7000-8000-00000000a003" })(init)
      : ok({ items: [DRAFT, ON_SALE] });
  return routedFetch({
    "/me": () => ok(me),
    [LIST]: plans,
    "/hotels-admin/demo-set": demo,
    [`${LIST}/${ON_SALE.id}/retire`]: post("retire", { ...ON_SALE, status: "retired" }),
  });
}

async function renderScreen(fetchImpl: FetchFn): Promise<void> {
  await renderWithApi(<PlansScreen />, fetchImpl);
}

describe("PlansScreen", () => {
  it("lists every plan with its price and state, and opens the one on sale beside them", async () => {
    await renderScreen(plansFetch({ posts: [] }));
    const gold = within(await screen.findByTestId("plan-row-gold"));
    expect(gold.getByText("Draft")).toBeOnTheScreen();
    const discovery = within(await screen.findByTestId("plan-discovery"));
    expect(discovery.getByRole("header", { name: "Hotel Discovery" })).toBeOnTheScreen();
    expect(discovery.getByText("On sale")).toBeOnTheScreen();
    expect(discovery.getByText("₹50,000")).toBeOnTheScreen();
    expect(discovery.getByText("30 days")).toBeOnTheScreen();
    expect(screen.queryByTestId("plan-gold")).toBeNull();
    expect(await screen.findByTestId("plan-new")).toBeOnTheScreen();
  });

  it("lets Finance read the plans, with nothing to press", async () => {
    await renderScreen(plansFetch({ posts: [] }, meFixture(["FA"])));
    await fireEvent.press(await screen.findByTestId("plan-row-gold"));
    const gold = within(screen.getByTestId("plan-gold"));
    // How long it runs is still to be decided: a dash, read as "not given".
    expect(gold.getByLabelText("How long: not given")).toBeOnTheScreen();
    expect(screen.queryByTestId("plan-new")).toBeNull();
    expect(screen.queryByTestId("plan-edit")).toBeNull();
    expect(screen.queryByText("Before it can go on sale")).toBeNull();
  });

  it("names what a draft lacks, and won't put it on sale until then", async () => {
    await renderScreen(plansFetch({ posts: [] }));
    await screen.findByTestId("plan-new");
    await fireEvent.press(screen.getByTestId("plan-row-gold"));
    const gold = within(screen.getByTestId("plan-gold"));
    expect(gold.getByText("Before it can go on sale")).toBeOnTheScreen();
    expect(
      gold.getByText("Set how many days the plan runs. Name the terms version clients accept."),
    ).toBeOnTheScreen();
    expect(gold.getByTestId("plan-publish")).toBeDisabled();
  });

  it("stops selling a plan after asking, saying who keeps it", async () => {
    const captured: Captured = { posts: [] };
    await renderScreen(plansFetch(captured));
    await screen.findByTestId("plan-new");
    await fireEvent.press(screen.getByTestId("plan-retire"));
    expect(
      await screen.findByText(/The 3 clients on it keep it until it ends\./),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("plan-retire-confirm-confirm"));
    expect(await screen.findByText("The plan is no longer sold")).toBeOnTheScreen();
    expect(captured.posts).toEqual([{ path: "retire", body: {} }]);
  });

  it("adds a plan as a draft from the form", async () => {
    const captured: Captured = { posts: [] };
    await renderScreen(plansFetch(captured));
    await fireEvent.press(await screen.findByTestId("plan-new"));
    expect(screen.getByTestId("plan-form-submit")).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Platinum");
    await fireEvent.changeText(screen.getByTestId("plan-key"), "platinum");
    await fireEvent.changeText(screen.getByTestId("plan-price"), "1,50,000");
    await fireEvent.press(screen.getByTestId("plan-module-support-full"));
    await fireEvent.press(screen.getByTestId("plan-form-submit"));
    expect(await screen.findByText("Plan saved as a draft")).toBeOnTheScreen();
    expect(captured.posts[0]?.body).toMatchObject({
      planKey: "platinum",
      name: "Platinum",
      price: { minor: 15_000_000, currency: "INR" },
      modules: [{ moduleKey: "support", accessLevel: "full" }],
    });
  });
});

describe("PlansScreen, what a demo shows", () => {
  it("shows the hotels in the demo and where to change them", async () => {
    await renderScreen(plansFetch({ posts: [] }));
    const demo = within(await screen.findByTestId("plans-demo"));
    expect(await demo.findByText("Lake Palace")).toBeOnTheScreen();
    expect(demo.getByText("Udaipur")).toBeOnTheScreen();
    await fireEvent.press(demo.getByTestId("plans-demo-change"));
    expect(mockPush).toHaveBeenCalledWith("/hotels-admin");
  });

  it("keeps the plans when the demo can't be read", async () => {
    await renderScreen(plansFetch({ posts: [] }, meFixture(), () => failure("internal", 500)));
    // The card has the same title while it loads, so wait for the error itself.
    expect(await screen.findByText("Try again")).toBeOnTheScreen();
    expect(screen.getByText("The demo")).toBeOnTheScreen();
    expect(screen.queryByTestId("plans-demo")).toBeNull();
    expect(screen.getByTestId("plan-discovery")).toBeOnTheScreen();
  });
});
