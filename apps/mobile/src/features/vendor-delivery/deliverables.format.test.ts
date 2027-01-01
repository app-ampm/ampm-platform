import {
  deliverableAbout,
  deliverableChips,
  deliverableStory,
  deliverySoFar,
  moveLabel,
} from "./deliverables.format";
import { ALBUM, deliverableFixture, HERE, RIGHT, TEASER } from "./vendor-delivery.test-utils";

const NOW = new Date("2026-11-06T06:30:00.000Z");
const labels = (it: Parameters<typeof deliverableChips>[0]) =>
  deliverableChips(it, NOW).map(({ label }) => label);

describe("where something a vendor brings stands", () => {
  it("is late once its day has gone, unless it has come", () => {
    expect(labels(TEASER)).toEqual(["Under way", "Two days late"]);
    expect(labels({ ...TEASER, dueDate: "2026-11-06" })).toEqual(["Under way"]);
    expect(labels({ ...TEASER, status: "delivered" })).toEqual(["Delivered"]);
    expect(labels({ ...TEASER, status: "rejected" })).toEqual(["To put right", "Two days late"]);
  });

  it("says what it is for and by when, as far as it is known", () => {
    expect(deliverableAbout(TEASER)).toBe("Sangeet. Due Wed 4 November 2026 at 18:00");
    expect(deliverableAbout(ALBUM)).toBe("Due Sat 20 March 2027");
    expect(deliverableAbout(deliverableFixture({ dueDate: null }))).toBeNull();
  });

  it("says who saw it, who found it right, and what to put right", () => {
    expect(deliverableStory(ALBUM, NOW)).toBeNull();
    expect(deliverableStory(HERE, NOW)).toBe("Marked as delivered 5 November by Kabir Malhotra");
    expect(deliverableStory(RIGHT, NOW)).toBe("Accepted 4 November by Kabir Malhotra");
    expect(deliverableStory({ ...HERE, status: "rejected", toPutRight: "Too dark" }, NOW)).toBe(
      "To put right: “Too dark”",
    );
  });

  it("adds up what is accepted", () => {
    expect(deliverySoFar({ items: [RIGHT, ALBUM, HERE] })).toBe("1 of 3 accepted");
  });
});

it("names going back from delivered as the mistake it puts right", () => {
  expect(moveLabel("delivered", "in_progress")).toBe("Not delivered yet");
  expect(moveLabel("pending", "in_progress")).toBe("They’ve started");
});
