import type { ReactElement } from "react";

import { uiCopy } from "@ampm/ui";

import { fireEvent, screen, waitFor, within } from "../../test/render";
import {
  ENQUIRY_ID,
  MILESTONE_ID,
  VISIT_ID,
  hotelTeamMeFixture,
  milestoneFixture,
  ok,
  page,
  renderWithApi,
  routedFetch,
  visitFixture,
  type SentRequest,
} from "./consultancy-admin.test-utils";
import { MilestonesSection } from "./milestones-section";
import { VisitsSection } from "./visits-section";

const VISITS = "GET /consultancy-admin/site-visits";
const MILESTONES = "GET /consultancy-admin/booking-milestones";

/** A section over one record, read by the Hotel team unless `role` says who; its writes answer. */
async function renderSection(
  section: ReactElement,
  records: Readonly<Record<string, readonly unknown[]>>,
  role = "HT",
): Promise<SentRequest[]> {
  const sent: SentRequest[] = [];
  const reads = Object.fromEntries(
    Object.entries(records).map(([route, items]) => [route, () => page(items)]),
  );
  const writes = {
    [`PATCH /consultancy-admin/site-visits/${VISIT_ID}/status`]: () =>
      ok(visitFixture({ status: "confirmed" })),
    [`PATCH /consultancy-admin/booking-milestones/${MILESTONE_ID}/status`]: () =>
      ok(milestoneFixture({ status: "done" })),
  };
  const signedIn = { "GET /me": () => ok({ ...hotelTeamMeFixture(), roles: [role] }) };
  await renderWithApi(section, routedFetch({ ...signedIn, ...reads, ...writes }, sent));
  return sent;
}

const writes = (sent: readonly SentRequest[]) => sent.filter(({ method }) => method !== "GET");

describe("VisitsSection", () => {
  it("puts the visit on the line, its internal notes in the internal panel, and confirms it", async () => {
    const sent = await renderSection(<VisitsSection enquiryId={ENQUIRY_ID} />, {
      [VISITS]: [visitFixture()],
    });
    expect(await screen.findByLabelText("20 November 2026, current step")).toBeOnTheScreen();
    const visits = screen.getByTestId("site-visits");
    expect(within(visits).getByText("Proposed")).toBeOnTheScreen();
    expect(within(visits).getByText(uiCopy.internalPanel.label)).toBeOnTheScreen();
    expect(
      within(visits).getByText("Attendees: Meera and the hotel's sales manager"),
    ).toBeOnTheScreen();
    await fireEvent.press(
      await screen.findByRole("button", { name: "Confirmed: the visit on 20 November 2026" }),
    );
    await waitFor(() =>
      expect(writes(sent)).toEqual([
        {
          method: "PATCH",
          path: `/consultancy-admin/site-visits/${VISIT_ID}/status`,
          body: { status: "confirmed" },
        },
      ]),
    );
  });

  it("lists visits oldest first, a finished one with no more moves", async () => {
    await renderSection(<VisitsSection enquiryId={ENQUIRY_ID} />, {
      [VISITS]: [
        visitFixture({ id: "018f0000-0000-7000-8000-0000000005a2", status: "cancelled" }),
        visitFixture({ scheduledAt: "2026-11-10T05:30:00.000Z", status: "completed" }),
      ],
    });
    const labels = (await screen.findAllByLabelText(/November 2026, /)).map(
      (step) => step.props.accessibilityLabel as string,
    );
    expect(labels).toEqual(["10 November 2026, done", "20 November 2026, not started"]);
    expect(within(screen.getByTestId("site-visits")).queryByRole("button")).toBeNull();
  });

  it("says what creates the first one", async () => {
    await renderSection(<VisitsSection enquiryId={ENQUIRY_ID} />, { [VISITS]: [] });
    expect(
      await screen.findByText(
        "No site visit yet. Schedule one when the client wants to see the hotel.",
      ),
    ).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: "New site visit" })).toBeOnTheScreen();
  });
});

describe("MilestonesSection", () => {
  it("puts the milestone on the line with its amount, and marks it done", async () => {
    // Due on the day staff picked, sent as midnight UTC (consultancy-admin.form.ts).
    const milestone = milestoneFixture({ dueAt: "2027-01-31T00:00:00.000Z" });
    const sent = await renderSection(<MilestonesSection enquiryId={ENQUIRY_ID} />, {
      [MILESTONES]: [milestone],
    });
    expect(
      await screen.findByLabelText("Advance payment, current step, Due 31 January 2027"),
    ).toBeOnTheScreen();
    const milestones = screen.getByTestId("milestones");
    expect(within(milestones).getByText("Pending")).toBeOnTheScreen();
    expect(within(milestones).getByText("₹9,50,000")).toBeOnTheScreen();
    await fireEvent.press(await screen.findByRole("button", { name: "Done: Advance payment" }));
    await waitFor(() =>
      expect(writes(sent)).toEqual([
        {
          method: "PATCH",
          path: `/consultancy-admin/booking-milestones/${MILESTONE_ID}/status`,
          body: { status: "done" },
        },
      ]),
    );
  });

  it("says what creates the first one", async () => {
    await renderSection(<MilestonesSection enquiryId={ENQUIRY_ID} />, { [MILESTONES]: [] });
    expect(
      await screen.findByText("No milestone yet. Add them once the hotel holds the dates."),
    ).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: "New milestone" })).toBeOnTheScreen();
  });
});
