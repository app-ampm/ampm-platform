import type { ReactElement } from "react";

import { fireEvent, screen, waitFor } from "../../test/render";
import { AGREEMENT_ID, agreementFixture } from "./commercial.fixtures";
import {
  ENQUIRY_ID,
  hotelTeamMeFixture,
  milestoneFixture,
  MILESTONE_ID,
  ok,
  page,
  renderWithApi,
  routedFetch,
  visitFixture,
  VISIT_ID,
  type SentRequest,
} from "./consultancy-admin.test-utils";
import { AgreementSection } from "./enquiry-agreements";
import { MilestonesSection } from "./milestones-section";
import { VisitsSection } from "./visits-section";

const VISITS = "/consultancy-admin/site-visits";
const MILESTONES = "/consultancy-admin/booking-milestones";
const AGREEMENTS = "/crm/service-agreements";

/** A section over one record, read by someone with `role`; every write answers with the record. */
async function renderSection(section: ReactElement, path: string, record: object, role = "HT") {
  const sent: SentRequest[] = [];
  const routes = {
    "GET /me": () => ok({ ...hotelTeamMeFixture(), roles: [role] }),
    [`GET ${path}`]: () => page([record]),
    [`PATCH ${VISITS}/${VISIT_ID}`]: () => ok(record),
    [`PATCH ${MILESTONES}/${MILESTONE_ID}`]: () => ok(record),
    [`PATCH ${AGREEMENTS}/${AGREEMENT_ID}`]: () => ok(record),
  };
  await renderWithApi(section, routedFetch(routes, sent));
  return () => sent.filter(({ method }) => method === "PATCH").map(({ body }) => body);
}

const press = async (name: string) => fireEvent.press(await screen.findByRole("button", { name }));
const type = (testID: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(testID), text);
const saved = (title: string) => screen.findByText(title);

describe("correcting an enquiry's records where they stand (D-274)", () => {
  it("writes down how a visit went, and sends no day that didn't change", async () => {
    const bodies = await renderSection(
      <VisitsSection enquiryId={ENQUIRY_ID} />,
      VISITS,
      visitFixture({ status: "confirmed" }),
    );
    await press("Edit the visit on 20 November 2026");
    expect(screen.getByTestId("visit-date")).toHaveDisplayValue("20 November 2026");
    await type("visit-outcome", "They liked the lawn");
    await press("Save");
    expect(await saved("Visit saved")).toBeOnTheScreen();
    const attendeesText = "Meera and the hotel's sales manager";
    expect(bodies()).toEqual([{ attendeesText, outcomeInternal: "They liked the lawn" }]);
    expect(screen.queryByTestId("visit-edit-sheet")).toBeNull();
  });

  it("moves a visit to another day", async () => {
    const visit = visitFixture({ attendeesText: null });
    const bodies = await renderSection(<VisitsSection enquiryId={ENQUIRY_ID} />, VISITS, visit);
    await press("Edit the visit on 20 November 2026");
    await type("visit-date", "14/2/2027");
    await press("Save");
    await waitFor(() =>
      expect(bodies()).toEqual([
        { scheduledAt: "2027-02-14T00:00:00.000Z", attendeesText: null, outcomeInternal: null },
      ]),
    );
  });

  it("changes a step's due date and takes its amount away", async () => {
    const bodies = await renderSection(
      <MilestonesSection enquiryId={ENQUIRY_ID} />,
      MILESTONES,
      milestoneFixture({ dueAt: "2027-01-31T00:00:00.000Z" }),
      "FA",
    );
    await press("Edit Advance payment");
    expect(screen.getByTestId("milestone-amount")).toHaveDisplayValue("950000");
    await type("milestone-due", "15 February 2027");
    await type("milestone-amount", "");
    await press("Save");
    expect(await saved("Milestone saved")).toBeOnTheScreen();
    expect(bodies()).toEqual([{ dueAt: "2027-02-15T00:00:00.000Z", amount: null }]);
    // Finance corrects a step and adds none.
    expect(screen.queryByRole("button", { name: "New milestone" })).toBeNull();
  });

  it("corrects a draft agreement's fee, and offers no edit once it is sent", async () => {
    const section = <AgreementSection enquiryId={ENQUIRY_ID} accountId="acc" />;
    const bodies = await renderSection(section, AGREEMENTS, agreementFixture());
    await press("Edit the Rate negotiation agreement");
    await type("agreement-fee", "30000");
    await press("Save");
    expect(await saved("Agreement saved")).toBeOnTheScreen();
    expect(bodies()).toEqual([
      expect.objectContaining({
        fee: { minor: 3_000_000, currency: "INR" },
        feeStructure: "fixed",
      }),
    ]);
    await screen.unmount();
    await renderSection(section, AGREEMENTS, agreementFixture({ status: "sent" }));
    expect(await screen.findByRole("button", { name: "Cancel agreement" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: /^Edit/ })).toBeNull();
  });

  it("leaves the buttons out for someone who only reads the visits", async () => {
    await renderSection(<VisitsSection enquiryId={ENQUIRY_ID} />, VISITS, visitFixture(), "SM");
    expect(await screen.findByText("Proposed")).toBeOnTheScreen();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
