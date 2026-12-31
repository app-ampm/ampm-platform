import { leadStatus } from "@ampm/core";

import {
  PIPELINE_STATUSES,
  activityLabel,
  formatMoment,
  formatStay,
  isOpenLead,
  leadFacts,
  leadPlan,
  statusLabel,
  statusTone,
} from "./sales.format";
import { leadFixture } from "./sales.test-utils";

describe("the pipeline", () => {
  it("runs in the status machine's order, New to Closed", () => {
    expect(PIPELINE_STATUSES).toEqual(leadStatus.options);
    expect(PIPELINE_STATUSES[0]).toBe("new");
    expect(PIPELINE_STATUSES.at(-1)).toBe("closed");
  });

  it("names every stage with a word and gives it a chip treatment", () => {
    for (const status of PIPELINE_STATUSES) {
      expect(statusLabel(status)).toMatch(/^[A-Z]/);
      expect(statusTone(status)).toBeTruthy();
    }
    expect(statusLabel("follow_up")).toBe("Follow-up");
    expect(statusTone("converted")).toBe("success");
    expect(statusTone("new")).toBe("danger");
  });

  it("counts a lead as open until it is converted or closed", () => {
    expect(isOpenLead("new")).toBe(true);
    expect(isOpenLead("follow_up")).toBe(true);
    expect(isOpenLead("converted")).toBe(false);
    expect(isOpenLead("closed")).toBe(false);
  });
});

describe("formatStay", () => {
  it("writes a range the way the mocks do", () => {
    expect(formatStay("2027-02-12", "2027-02-14")).toBe("12 to 14 February 2027");
    expect(formatStay("2027-02-28", "2027-03-02")).toBe("28 February to 2 March 2027");
    expect(formatStay("2027-12-30", "2028-01-02")).toBe("30 December 2027 to 2 January 2028");
  });

  it("writes one day when only one is known or both are the same", () => {
    expect(formatStay("2027-02-12", null)).toBe("12 February 2027");
    expect(formatStay(null, "2027-02-14")).toBe("14 February 2027");
    expect(formatStay("2027-02-12", "2027-02-12")).toBe("12 February 2027");
  });

  it("gives nothing without dates", () => {
    expect(formatStay(null, null)).toBeNull();
  });
});

describe("formatMoment", () => {
  it("writes the device's day and time", () => {
    expect(formatMoment(new Date(2026, 10, 5, 18, 2).toISOString())).toBe("5 November 2026, 18:02");
  });
});

describe("lead lines", () => {
  const nothing = {
    destinationText: null,
    tentativeDateFrom: null,
    tentativeDateTo: null,
    guestEstimate: null,
  };

  it("joins where, the month and how many on a card, leaving out what the lead did not give", () => {
    expect(leadPlan(leadFixture())).toBe("Udaipur or Goa, December 2027, 250 guests");
    expect(leadPlan(leadFixture({ ...nothing, guestEstimate: 250 }))).toBe("250 guests");
    expect(leadPlan(leadFixture(nothing))).toBe("No plans given yet");
  });

  it("gives the days on the lead's own page, or nothing", () => {
    expect(leadFacts(leadFixture())).toBe(
      "Udaipur or Goa, 12 to 14 December 2027, about 250 guests",
    );
    expect(leadFacts(leadFixture(nothing))).toBeUndefined();
  });

  it("names every activity type", () => {
    expect(activityLabel("call_request")).toBe("Call request");
    expect(activityLabel("whatsapp")).toBe("WhatsApp");
  });
});
