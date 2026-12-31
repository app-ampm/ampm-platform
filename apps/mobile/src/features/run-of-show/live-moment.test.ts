import { momentShare, nextWords } from "./live-moment";
import { DINNER, PHOTOS } from "./run-of-show.test-utils";

/** 21:12 on the evening. */
const NOW = new Date("2027-02-13T15:42:00.000Z");
const at = (clock: string) => new Date(`2027-02-13T${clock}:00.000Z`).toISOString();
const ON = {
  ...DINNER,
  status: "in_progress",
  startedAt: at("15:30"),
  endsAt: at("16:15"),
} as const;

describe("how far a moment has come (ALive)", () => {
  it("is measured until it is to be over, or until what follows begins", () => {
    expect(momentShare(ON, PHOTOS, NOW)).toBeCloseTo(12 / 45);
    const next = { startsAt: at("15:54") };
    expect(momentShare({ ...ON, endsAt: null }, next, NOW)).toBeCloseTo(12 / 24);
  });

  it("is full once it should have been over", () => {
    expect(momentShare({ ...ON, endsAt: at("15:40") }, undefined, NOW)).toBe(1);
  });

  it("is not known of one to come, without an end, or that began after it was to be over", () => {
    expect(momentShare({ ...ON, status: "pending" }, PHOTOS, NOW)).toBeNull();
    expect(momentShare({ ...ON, endsAt: null }, undefined, NOW)).toBeNull();
    expect(momentShare({ ...ON, endsAt: at("15:20") }, undefined, NOW)).toBeNull();
  });
});

describe("what follows (ALive)", () => {
  const said = (clock: string) => nextWords({ title: "Dinner opens", startsAt: at(clock) }, NOW);

  it("says when, and how long there is", () => {
    expect(said("16:20")).toBe("Dinner opens at 21:50, in 38 minutes");
    expect(said("15:43")).toBe("Dinner opens at 21:13, in 1 minute");
    expect(said("16:52")).toBe("Dinner opens at 22:22, in 1 h 10 min");
    expect(said("17:42")).toBe("Dinner opens at 23:12, in 2 h");
  });

  it("says no time that is over", () => {
    expect(said("15:30")).toBe("Dinner opens at 21:00");
  });
});
