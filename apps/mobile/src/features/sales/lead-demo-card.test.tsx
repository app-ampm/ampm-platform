import type { LeadDemoView, LeadView, MeResponse } from "@ampm/core";

import { fireEvent, screen } from "../../test/render";
import { LeadDemoCard } from "./lead-demo-card";
import {
  LEAD_ID,
  leadFixture,
  ok,
  renderWithApi,
  routedFetch,
  staffMeFixture,
} from "./sales.test-utils";

const DEMO_PATH = `/crm/leads/${LEAD_ID}/demo`;
type Routes = Parameters<typeof routedFetch>[0];

function demoFixture(overrides: Partial<LeadDemoView> = {}): LeadDemoView {
  return {
    accountId: "018f0000-0000-7000-8000-0000000004ac",
    userId: "018f0000-0000-7000-8000-0000000005ac",
    phone: "+919911023344",
    status: "active",
    changedAt: "2026-12-16T10:00:00Z",
    lastSignInAt: null,
    ...overrides,
  };
}

async function renderCard(
  lead: LeadView,
  routes: Routes,
  roles: MeResponse["roles"] = ["SM"],
): Promise<void> {
  const fetch = routedFetch({ "/me": () => ok(staffMeFixture(roles)), ...routes });
  await renderWithApi(<LeadDemoCard lead={lead} />, fetch);
}

describe("LeadDemoCard — grant and revoke (TW-11, D-205)", () => {
  it("grants a demo to the lead's mobile", async () => {
    const bodies: unknown[] = [];
    await renderCard(leadFixture(), {
      [DEMO_PATH]: (init) => {
        if (init?.method !== "POST") return ok({ demo: null });
        bodies.push(JSON.parse(String(init.body)));
        return ok({ demo: demoFixture() });
      },
    });
    expect(await screen.findByDisplayValue("+919911023344")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("lead-demo-grant"));
    expect(await screen.findByText("Demo granted")).toBeOnTheScreen();
    expect(bodies).toEqual([{ phone: "+919911023344" }]);
  });

  it("asks for a mobile before granting, and sends nothing without one", async () => {
    const bodies: unknown[] = [];
    await renderCard(leadFixture({ phone: null }), {
      [DEMO_PATH]: (init) => {
        if (init?.method === "POST") bodies.push(init.body);
        return ok({ demo: null });
      },
    });
    await fireEvent.press(await screen.findByTestId("lead-demo-grant"));
    expect(await screen.findByText("Enter the prospect's mobile number")).toBeOnTheScreen();
    expect(bodies).toEqual([]);
  });

  it("shows a live demo and revokes it after a confirm", async () => {
    const revoked: string[] = [];
    await renderCard(leadFixture({ status: "demo_offered" }), {
      [DEMO_PATH]: () => ok({ demo: demoFixture() }),
      [`${DEMO_PATH}/revoke`]: () => {
        revoked.push("revoke");
        return ok({ demo: demoFixture({ status: "revoked" }) });
      },
    });
    expect(await screen.findByText("Live")).toBeOnTheScreen();
    expect(screen.getByText("Not yet")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("lead-demo-revoke"));
    await fireEvent.press(await screen.findByTestId("lead-demo-revoke-confirm-confirm"));
    expect(await screen.findByText("Demo revoked")).toBeOnTheScreen();
    expect(revoked).toEqual(["revoke"]);
  });

  it("offers Grant demo again on a revoked demo", async () => {
    await renderCard(leadFixture({ status: "demo_offered" }), {
      [DEMO_PATH]: () => ok({ demo: demoFixture({ status: "revoked" }) }),
    });
    expect(await screen.findByText("Grant demo again")).toBeOnTheScreen();
    expect(screen.getByText("Revoked")).toBeOnTheScreen();
  });

  it("offers no action to a role that only reads leads", async () => {
    await renderCard(leadFixture(), { [DEMO_PATH]: () => ok({ demo: null }) }, ["HT"]);
    expect(await screen.findByTestId("lead-demo")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-demo-grant")).toBeNull();
  });
});
