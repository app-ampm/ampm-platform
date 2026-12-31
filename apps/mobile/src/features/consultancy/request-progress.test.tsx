import type { SiteVisitClientView } from "@ampm/core";
import { formRound } from "@ampm/ui/testing";

import { renderWithApi } from "../../test/api";
import { setToday } from "../../test/clock";
import { screen, within } from "../../test/render";
import { ENQUIRY_ID, fakeApi, HOTEL_ID, ok, page } from "./consultancy.fixtures";
import { VisitsSection } from "./request-progress";

const STAMP = "2026-12-01T10:00:00.000Z";

/** A visit planned for 22 December 2026, as the client reads it. */
const VISIT: SiteVisitClientView = {
  id: "018f0000-0000-7000-8000-0000000005a1",
  enquiryId: ENQUIRY_ID,
  hotelId: HOTEL_ID,
  scheduledAt: "2026-12-22T00:00:00.000Z",
  status: "confirmed",
  clientFeedback: null,
  createdAt: STAMP,
  updatedAt: STAMP,
};

async function renderVisit(overrides: Partial<SiteVisitClientView> = {}): Promise<void> {
  const route = `GET /consultancy/enquiries/${ENQUIRY_ID}/visits`;
  const api = fakeApi({ [route]: ok(page([{ ...VISIT, ...overrides }])) });
  await renderWithApi(<VisitsSection enquiryId={ENQUIRY_ID} />, api);
  await screen.findByText("Your visit, 22 December 2026");
}

describe("the client's visit to a hotel (D-274)", () => {
  it("says when it will ask what they thought, and asks once the day has come", async () => {
    setToday("2026-12-21T06:30:00.000Z");
    await renderVisit();
    expect(screen.getByText("Once you’ve been, tell us here what you thought of it.")).toBeTruthy();
    expect(screen.queryByTestId("visit-save")).toBeNull();
    await screen.unmount();
    setToday("2026-12-22T06:30:00.000Z");
    await renderVisit();
    const words = screen.getByLabelText("What did you think of it?");
    // Together above a phone's keyboard.
    expect(within(formRound(words)).getByTestId("visit-save")).toBeOnTheScreen();
  });

  it("asks nothing of one called off", async () => {
    setToday("2026-12-30T06:30:00.000Z");
    await renderVisit({ status: "cancelled" });
    expect(screen.getByText(/^This visit isn’t happening/)).toBeOnTheScreen();
    expect(screen.queryByTestId("visit-save")).toBeNull();
  });
});
