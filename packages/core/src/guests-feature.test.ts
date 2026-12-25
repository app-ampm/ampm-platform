import { describe, expect, it } from "vitest";

import { WEDDINGS_FEATURE } from "./features";
import { GUESTS_FEATURE, isGuestListOn } from "./guests-feature";

describe("the guest list's switch (D-353)", () => {
  it("opens it only while weddings are on too", () => {
    expect(isGuestListOn({ [WEDDINGS_FEATURE]: true, [GUESTS_FEATURE]: true })).toBe(true);
    expect(isGuestListOn({ [WEDDINGS_FEATURE]: false, [GUESTS_FEATURE]: true })).toBe(false);
    expect(isGuestListOn({ [GUESTS_FEATURE]: true })).toBe(false);
    expect(isGuestListOn({ [WEDDINGS_FEATURE]: true })).toBe(false);
    expect(isGuestListOn({})).toBe(false);
  });
});
