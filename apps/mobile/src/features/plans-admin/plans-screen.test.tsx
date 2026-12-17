import type { MeResponse, PlanAdminView } from "@ampm/core";

import { fireEvent, screen } from "../../test/render";
import { meFixture, ok, renderWithApi, routedFetch, type FetchFn } from "../admin/admin.test-utils";
import { PlansScreen } from "./plans-screen";

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: jest.fn(), replace: jest.fn(), push: jest.fn() }),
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

interface Captured {
  readonly posts: { path: string; body: unknown }[];
}

function plansFetch(captured: Captured, me: MeResponse = meFixture()): FetchFn {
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
    [`${LIST}/${ON_SALE.id}/retire`]: post("retire", { ...ON_SALE, status: "retired" }),
  });
}

async function renderScreen(fetchImpl: FetchFn): Promise<void> {
  await renderWithApi(<PlansScreen />, fetchImpl);
}

describe("PlansScreen", () => {
  it("lists every plan with its status, price and clients, and lets the Super Admin add one", async () => {
    await renderScreen(plansFetch({ posts: [] }));
    expect(await screen.findByText("Hotel Discovery")).toBeOnTheScreen();
    expect(screen.getByText("On sale")).toBeOnTheScreen();
    expect(screen.getByText("Draft")).toBeOnTheScreen();
    expect(screen.getAllByText("₹50,000").length).toBeGreaterThan(0);
    expect(await screen.findByTestId("plan-new")).toBeOnTheScreen();
  });

  it("shows Finance the plans read-only", async () => {
    await renderScreen(plansFetch({ posts: [] }, meFixture(["FA"])));
    await fireEvent.press(await screen.findByLabelText(/^Gold, Draft/));
    expect(await screen.findByText("Not set")).toBeOnTheScreen();
    expect(screen.queryByTestId("plan-new")).toBeNull();
    expect(screen.queryByTestId("plan-edit")).toBeNull();
    expect(screen.queryByText("Before it can be published")).toBeNull();
  });

  it("names what a draft lacks and holds its publish until then", async () => {
    await renderScreen(plansFetch({ posts: [] }));
    await screen.findByTestId("plan-new");
    await fireEvent.press(await screen.findByLabelText(/^Gold, Draft/));
    expect(await screen.findByText("Before it can be published")).toBeOnTheScreen();
    expect(
      screen.getByText("Set how many days the plan runs. Name the terms version clients accept."),
    ).toBeOnTheScreen();
    expect(screen.getByTestId("plan-publish")).toBeDisabled();
  });

  it("retires a plan on sale after asking, saying who keeps it", async () => {
    const captured: Captured = { posts: [] };
    await renderScreen(plansFetch(captured));
    await screen.findByTestId("plan-new");
    await fireEvent.press(await screen.findByLabelText(/^Hotel Discovery, On sale/));
    await fireEvent.press(await screen.findByTestId("plan-retire"));
    expect(await screen.findByText(/3 running subscriptions keep it/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId("plan-retire-confirm-confirm"));
    expect(await screen.findByText("Plan retired: no longer sold")).toBeOnTheScreen();
    expect(captured.posts).toEqual([{ path: "retire", body: {} }]);
  });

  it("creates a plan as a draft from the form", async () => {
    const captured: Captured = { posts: [] };
    await renderScreen(plansFetch(captured));
    await fireEvent.press(await screen.findByTestId("plan-new"));
    expect(screen.getByTestId("plan-form-submit")).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId("plan-name"), "Platinum");
    await fireEvent.changeText(screen.getByTestId("plan-key"), "platinum");
    await fireEvent.changeText(screen.getByTestId("plan-price"), "1,50,000");
    await fireEvent.press(screen.getByTestId("plan-module-support-full"));
    await fireEvent.press(screen.getByTestId("plan-form-submit"));
    expect(await screen.findByText("Plan created as a draft")).toBeOnTheScreen();
    expect(captured.posts[0]?.body).toMatchObject({
      planKey: "platinum",
      name: "Platinum",
      price: { minor: 15_000_000, currency: "INR" },
      modules: [{ moduleKey: "support", accessLevel: "full" }],
    });
  });
});
