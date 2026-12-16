import type { LeadView } from "@ampm/core";
import { uiCopy } from "@ampm/ui";

import { fireEvent, screen } from "../../test/render";
import { LeadInviteCard } from "./lead-invite-card";
import {
  convertResultFixture,
  LEAD_ID,
  leadDemoFixture,
  leadFixture,
  ok,
  renderWithApi,
  routedFetch,
  staffMeFixture,
} from "./sales.test-utils";

const LEAD_PATH = `/crm/leads/${LEAD_ID}`;
type Routes = Parameters<typeof routedFetch>[0];

const CARRY_OVER_COPY =
  "Turns the demo into the client account. They keep signing in with +919911023344 and keep the hotels they saved; no invitation is sent.";

async function renderCard(lead: LeadView, routes: Routes): Promise<void> {
  const fetch = routedFetch({ "/me": () => ok(staffMeFixture()), ...routes });
  await renderWithApi(<LeadInviteCard lead={lead} />, fetch);
}

/** Presses the action and waits for its toast; then dismisses it, so no timer outlives the test. */
async function convertAndReadToast(action: string, title: string): Promise<void> {
  await fireEvent.press(await screen.findByText(action));
  expect(await screen.findByText(title)).toBeOnTheScreen();
  await fireEvent.press(screen.getByLabelText(uiCopy.dismiss));
}

describe("LeadInviteCard — a lead with a demo (D-208)", () => {
  it("carries a live demo over: says so before, sends nothing, and says so after", async () => {
    await renderCard(leadFixture({ status: "demo_accessed" }), {
      [`${LEAD_PATH}/demo`]: () => ok({ demo: leadDemoFixture() }),
      [`${LEAD_PATH}/convert`]: () => ok(convertResultFixture(false, true)),
    });
    expect(await screen.findByText(CARRY_OVER_COPY)).toBeOnTheScreen();
    expect(screen.queryByText("Create account and invite")).toBeNull();
    await convertAndReadToast("Create the client account", "Converted — the demo carries over");
  });

  it("invites afresh when the lead's demo was revoked", async () => {
    await renderCard(leadFixture({ status: "demo_accessed" }), {
      [`${LEAD_PATH}/demo`]: () => ok({ demo: leadDemoFixture({ status: "revoked" }) }),
      [`${LEAD_PATH}/convert`]: () => ok(convertResultFixture(true)),
    });
    expect(
      await screen.findByText(
        "Creates the client account and invites rohit@example.com to the client portal.",
      ),
    ).toBeOnTheScreen();
    await convertAndReadToast("Create account and invite", "Converted — invite sent");
  });
});
