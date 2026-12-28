import type { LeadView, MeResponse } from "@ampm/core";
import { formRound } from "@ampm/ui/testing";

import { fireEvent, screen, within } from "../../test/render";
import { LeadDemoCard } from "./lead-demo-card";
import {
  LEAD_ID,
  leadDemoFixture as demoFixture,
  leadFixture,
  ok,
  renderWithApi,
  routedFetch,
  staffMeFixture,
} from "./sales.test-utils";

const DEMO_PATH = `/crm/leads/${LEAD_ID}/demo`;
type Routes = Parameters<typeof routedFetch>[0];

async function renderCard(
  lead: LeadView,
  routes: Routes,
  roles: MeResponse["roles"] = ["SM"],
): Promise<void> {
  const fetch = routedFetch({ "/me": () => ok(staffMeFixture(roles)), ...routes });
  await renderWithApi(<LeadDemoCard lead={lead} />, fetch);
}

describe("LeadDemoCard, opening and closing (TW-11, D-205)", () => {
  it("opens a demo on the lead's mobile and email", async () => {
    const bodies: unknown[] = [];
    await renderCard(leadFixture(), {
      [DEMO_PATH]: (init) => {
        if (init?.method !== "POST") return ok({ demo: null });
        bodies.push(JSON.parse(String(init.body)));
        return ok({ demo: demoFixture() });
      },
    });
    expect((await screen.findByTestId("lead-demo-phone")).props.value).toBe("9911023344");
    expect(screen.getByTestId("lead-demo-email").props.value).toBe("rohit@example.com");
    await fireEvent.press(await screen.findByTestId("lead-demo-grant"));
    expect(await screen.findByText("Demo opened")).toBeOnTheScreen();
    expect(bodies).toEqual([{ phone: "+919911023344", email: "rohit@example.com" }]);
  });

  it("opens one without a mobile, on the email alone (D-442)", async () => {
    const bodies: unknown[] = [];
    await renderCard(leadFixture(), {
      [DEMO_PATH]: (init) => {
        if (init?.method !== "POST") return ok({ demo: null });
        bodies.push(JSON.parse(String(init.body)));
        return ok({ demo: demoFixture({ phone: null }) });
      },
    });
    await fireEvent.changeText(await screen.findByTestId("lead-demo-phone"), "");
    await fireEvent.press(screen.getByTestId("lead-demo-grant"));
    expect(await screen.findByText("Demo opened")).toBeOnTheScreen();
    expect(bodies).toEqual([{ phone: null, email: "rohit@example.com" }]);
  });

  it("keeps its button with the mobile, for a phone's keyboard", async () => {
    await renderCard(leadFixture(), { [DEMO_PATH]: () => ok({ demo: null }) });
    const form = within(formRound(await screen.findByTestId("lead-demo-phone")));
    expect(form.getByTestId("lead-demo-grant")).toBeOnTheScreen();
  });

  it("asks for a mobile or an email before opening one, and sends nothing without either", async () => {
    const bodies: unknown[] = [];
    await renderCard(leadFixture({ phone: null, email: null }), {
      [DEMO_PATH]: (init) => {
        if (init?.method === "POST") bodies.push(init.body);
        return ok({ demo: null });
      },
    });
    await fireEvent.press(await screen.findByTestId("lead-demo-grant"));
    expect(await screen.findByText("Enter their mobile or their email")).toBeOnTheScreen();
    expect(bodies).toEqual([]);
  });

  it("shows an open demo and closes it after a confirm", async () => {
    const revoked: string[] = [];
    await renderCard(leadFixture({ status: "demo_offered" }), {
      [DEMO_PATH]: () => ok({ demo: demoFixture() }),
      [`${DEMO_PATH}/revoke`]: () => {
        revoked.push("revoke");
        return ok({ demo: demoFixture({ status: "revoked" }) });
      },
    });
    expect(await screen.findByText("Open")).toBeOnTheScreen();
    expect(screen.getByLabelText("Last sign-in: Not yet")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByTestId("lead-demo-revoke"));
    await fireEvent.press(await screen.findByTestId("lead-demo-revoke-confirm-confirm"));
    expect(await screen.findByText("Demo closed")).toBeOnTheScreen();
    expect(revoked).toEqual(["revoke"]);
  });

  it("says who opened it: themselves on the website, or AMPM (D-442)", async () => {
    await renderCard(leadFixture({ status: "demo_accessed" }), {
      [DEMO_PATH]: () => ok({ demo: demoFixture({ isSelfOpened: true }) }),
    });
    expect(await screen.findByLabelText("Opened by: Themselves, on the website")).toBeOnTheScreen();
    expect(screen.getByLabelText("Email: rohit@example.com")).toBeOnTheScreen();
    expect(screen.getByLabelText("Mobile: +91 99110 23344")).toBeOnTheScreen();
  });

  it.each([
    ["has not typed the code yet", {}, /It opens by itself when they type the code we sent/],
    [
      "typed it, and it could not open",
      { contactConfirmedAt: "2026-12-16T10:00:00Z", contactConfirmedBy: "email" as const },
      /the demo couldn’t open by itself/,
    ],
    ["has joined since", { status: "converted" as const }, /^They asked for a demo\.$/],
    ["never asked", { requestedDemo: false }, /They haven’t asked for a demo/],
  ])("says why there is no demo when the lead %s", async (_, overrides, words) => {
    await renderCard(leadFixture(overrides), { [DEMO_PATH]: () => ok({ demo: null }) });
    expect(await screen.findByText(words)).toBeOnTheScreen();
  });

  it("offers to open a closed demo again", async () => {
    await renderCard(leadFixture({ status: "demo_offered" }), {
      [DEMO_PATH]: () => ok({ demo: demoFixture({ status: "revoked" }) }),
    });
    expect(await screen.findByText("Open the demo again")).toBeOnTheScreen();
    expect(screen.getByText("Closed")).toBeOnTheScreen();
  });

  it("offers no action to a role that only reads leads", async () => {
    await renderCard(leadFixture(), { [DEMO_PATH]: () => ok({ demo: null }) }, ["HT"]);
    expect(await screen.findByTestId("lead-demo")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-demo-grant")).toBeNull();
  });

  it("does not offer a project manager to close it: a lead is on none of their weddings", async () => {
    await renderCard(
      leadFixture({ status: "demo_offered" }),
      { [DEMO_PATH]: () => ok({ demo: demoFixture() }) },
      ["PM"],
    );
    expect(await screen.findByText("Open")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-demo-revoke")).toBeNull();
  });
});
