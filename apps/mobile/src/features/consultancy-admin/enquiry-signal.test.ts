import { enquiryFixture } from "./consultancy-admin.test-utils";
import {
  enquiryChip,
  enquirySignal,
  isWaitingOnAmpm,
  queueCardLabel,
  stayLine,
  waitingText,
} from "./enquiry-signal";

const SENT = "2026-11-03T09:12:00.000Z";
const after = (hours: number): number => Date.parse(SENT) + hours * 3_600_000;
const version = (status: "draft" | "shared" | "revision_requested") => ({
  id: "018f0000-0000-7000-8000-0000000008d1",
  versionNumber: 2,
  status,
});

describe("waitingText", () => {
  it("counts hours for the first two days, then days, and never says late", () => {
    expect(waitingText(SENT, after(0.5))).toBe("Just came in");
    expect(waitingText(SENT, after(5.9))).toBe("Waiting 5 h");
    expect(waitingText(SENT, after(47))).toBe("Waiting 47 h");
    expect(waitingText(SENT, after(48))).toBe("Waiting 2 days");
  });
});

describe("enquirySignal", () => {
  it("says what waits on AMPM as AMPM's: a new enquiry, a hotel's answer, changes asked for", () => {
    expect(enquirySignal(enquiryFixture(), after(72))).toEqual({
      text: "Waiting 3 days",
      isOurs: true,
    });
    expect(enquirySignal(enquiryFixture({ status: "response_received" }), after(1))).toEqual({
      text: "The hotel has answered",
      isOurs: true,
    });
    const asked = enquiryFixture({
      status: "client_decision",
      latestProposal: version("revision_requested"),
    });
    expect(enquirySignal(asked, after(1))).toEqual({
      text: "Proposal 2, changes asked",
      isOurs: true,
    });
  });

  it("says what it waits for otherwise: the proposal, else the status", () => {
    const sent = enquiryFixture({ status: "client_decision", latestProposal: version("shared") });
    expect(enquirySignal(sent, after(1))).toEqual({ text: "Proposal 2, sent", isOurs: false });
    expect(enquirySignal(enquiryFixture({ status: "awaiting_hotel" }), after(1))).toEqual({
      text: "Awaiting hotel",
      isOurs: false,
    });
  });

  it("says a finished enquiry's status, not the proposal it ended with", () => {
    const closed = enquiryFixture({ status: "closed", latestProposal: version("shared") });
    expect(enquirySignal(closed, after(1)).text).toBe("Closed");
  });
});

describe("enquiryChip", () => {
  it("is gold with the wait while AMPM acts next, else the status as the team says it", () => {
    expect(isWaitingOnAmpm(enquiryFixture())).toBe(true);
    expect(enquiryChip(enquiryFixture(), after(72))).toEqual({
      label: "Waiting 3 days",
      tone: "danger",
    });
    expect(enquiryChip(enquiryFixture({ status: "confirmed" }), after(72))).toEqual({
      label: "Confirmed",
      tone: "success",
    });
  });
});

describe("queueCardLabel", () => {
  it("speaks all the card shows and its status, saying nothing twice", () => {
    expect(stayLine(enquiryFixture())).toBe("12 to 14 February 2027, 300 guests");
    expect(queueCardLabel(enquiryFixture(), after(72))).toBe(
      "The Lake Pavilion, Ananya Sharma, 12 to 14 February 2027, 300 guests, Submitted, Waiting 3 days, Unassigned",
    );
    expect(queueCardLabel(enquiryFixture({ status: "awaiting_hotel" }), after(72))).toBe(
      "The Lake Pavilion, Ananya Sharma, 12 to 14 February 2027, 300 guests, Awaiting hotel, Unassigned",
    );
  });
});
