import type { ReactElement } from "react";

import type { LeadView, StaffRoleCode } from "@ampm/core";

import { renderAsStaff } from "@/test/as-staff";

import { screen, within } from "../../test/render";
import { LeadAboutPanel } from "./lead-about-panel";
import { LeadNextCard } from "./lead-next-card";
import { LeadStages } from "./lead-stages";
import { leadFixture, routedFetch } from "./sales.test-utils";

const OWNED = { ownerUserId: "018f0000-0000-7000-8000-00000000abcd", ownerName: "Sameer Sales" };
const show = (role: StaffRoleCode, ui: ReactElement) => renderAsStaff(role, ui, routedFetch({}));
const lead = (rest: Partial<LeadView> = {}) => leadFixture({ status: "contacted", ...rest });

/** A lead is Sales' to change; the hotel team and a project manager read it (permission-matrix §5.2). */
describe.each(["HT", "PM"] as const)("a lead, read by %s", (role) => {
  it("says who looks after it, with no way to take, merge or close it", async () => {
    await show(role, <LeadAboutPanel lead={lead(OWNED)} />);
    expect(screen.getByText("Sameer Sales")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("asks nothing of them while nobody has it", async () => {
    await show(role, <LeadAboutPanel lead={lead()} />);
    expect(screen.getByText("Nobody yet")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-advance-needs-owner")).toBeNull();
  });

  it("says the next step in words, with nothing to press", async () => {
    const nothing = jest.fn();
    await show(role, <LeadNextCard lead={lead(OWNED)} onAdd={nothing} onInvite={nothing} />);
    expect(within(screen.getByTestId("lead-next")).getByText("No next step")).toBeOnTheScreen();
    expect(screen.queryByTestId("lead-banner")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows the stages without a button to move it on", async () => {
    await show(role, <LeadStages lead={lead(OWNED)} />);
    expect(screen.queryByTestId("lead-advance")).toBeNull();
  });
});

describe("a lead, worked by Sales", () => {
  it("can be moved on and closed", async () => {
    await show("SM", <LeadStages lead={lead(OWNED)} />);
    expect(screen.getByTestId("lead-advance")).toBeOnTheScreen();
    await screen.unmount();
    await show("SM", <LeadAboutPanel lead={lead(OWNED)} />);
    expect(screen.getByRole("button", { name: "Close the lead" })).toBeOnTheScreen();
  });
});
