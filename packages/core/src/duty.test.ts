import { describe, expect, it } from "vitest";

import { dutyPress, dutyTimesAfter, isMissing } from "./duty";
import type { ShiftStatus } from "./schemas/roster";

/** 16:00 to 01:00 in India. */
const shift = (status: ShiftStatus) => ({
  status,
  startsAt: "2027-02-13T10:30:00.000Z",
  endsAt: "2027-02-13T19:30:00.000Z",
});
const at = (time: string) => new Date(`2027-02-13T${time}:00+05:30`);

describe("what somebody can say of their shift (D-421)", () => {
  it.each([
    ["12:59", "confirmed", null],
    ["13:00", "confirmed", "here"],
    ["13:00", "planned", "here"],
    ["18:00", "on_duty", "gone"],
    ["18:00", "off_duty", "back"],
    ["18:00", "cancelled", null],
  ] as const)("at %s of one that is %s: %s", (time, status, press) => {
    expect(dutyPress(shift(status), at(time))).toBe(press);
  });

  it("is that they go for as long as they are there, and nothing long after", () => {
    const morning = new Date("2027-02-14T09:00:00+05:30");
    expect(dutyPress(shift("on_duty"), morning)).toBe("gone");
    expect(dutyPress(shift("confirmed"), morning)).toBeNull();
    expect(dutyPress(shift("off_duty"), new Date("2027-02-14T03:59:00+05:30"))).toBe("back");
  });
});

describe("who is missing", () => {
  it("is whoever should be there for ten minutes and has not said so", () => {
    expect(isMissing(shift("confirmed"), at("16:09"))).toBe(false);
    expect(isMissing(shift("confirmed"), at("16:10"))).toBe(true);
    expect(isMissing(shift("on_duty"), at("16:10"))).toBe(false);
    expect(isMissing(shift("confirmed"), new Date("2027-02-14T01:00:00+05:30"))).toBe(false);
  });
});

describe("when somebody came and went", () => {
  it("keeps when they first came, and forgets both once it was a mistake", () => {
    const came = dutyTimesAfter({ onDutyAt: null, offDutyAt: null }, "on_duty", "16:00");
    expect(came).toEqual({ onDutyAt: "16:00", offDutyAt: null });
    const went = dutyTimesAfter(came, "off_duty", "18:00");
    expect(went).toEqual({ onDutyAt: "16:00", offDutyAt: "18:00" });
    expect(dutyTimesAfter(went, "on_duty", "19:00")).toEqual(came);
    expect(dutyTimesAfter(came, "confirmed", "19:00")).toEqual({ onDutyAt: null, offDutyAt: null });
  });
});
