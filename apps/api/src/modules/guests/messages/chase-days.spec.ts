import { describe, expect, it } from "vitest";

import { callDay, reminderDay, type AskedSoFar } from "./chase-days.js";

const POLICY = { everyDays: 7, times: 2, callAfterDays: 2 };
const asked = (reminders = 0, remindedOn: string | null = null): AskedSoFar => ({
  invitedOn: "2026-11-01",
  reminders,
  remindedOn,
});

describe("when a home that has not answered hears again (AC-10.10, D-375)", () => {
  it("is reminded so many days after the invitation, and as many times as AMPM set", () => {
    expect(reminderDay(asked(), POLICY)).toBe("2026-11-08");
    expect(reminderDay(asked(1, "2026-11-08"), POLICY)).toBe("2026-11-15");
    expect(reminderDay(asked(2, "2026-11-15"), POLICY)).toBeNull();
    expect(reminderDay(asked(), { everyDays: 7, times: 0 })).toBeNull();
  });

  it("has the same rest between two when the first went late", () => {
    expect(reminderDay(asked(1, "2026-11-20"), POLICY)).toBe("2026-11-27");
  });

  it("is called once the last reminder had its time, whether or not any went out", () => {
    expect(callDay(asked(2, "2026-11-15"), POLICY)).toBe("2026-11-17");
    expect(callDay(asked(), POLICY)).toBe("2026-11-17");
    expect(callDay(asked(2, "2026-11-27"), POLICY)).toBe("2026-11-29");
  });

  it("is neither reminded nor called before an invitation reached out to it", () => {
    const never = { invitedOn: null, reminders: 0, remindedOn: null };
    expect(reminderDay(never, POLICY)).toBeNull();
    expect(callDay(never, POLICY)).toBeNull();
  });
});
