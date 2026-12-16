import { describe, expect, it } from "vitest";

import { MASKED_TEXT, maskJson } from "./hotel-intake-mask.rules.js";

const ASHA = { fullName: "Asha Rao", phone: "+919876543210" };

describe("maskJson (Slice 14c)", () => {
  it("masks a mobile however it was written, and the name wherever it appears", () => {
    expect(
      maskJson(
        { name: "asha rao", phone: "+91 98765-43210", note: "Call Asha Rao after 6", rooms: 40 },
        ASHA,
      ),
    ).toEqual({
      name: MASKED_TEXT,
      phone: MASKED_TEXT,
      note: `Call ${MASKED_TEXT} after 6`,
      rooms: 40,
    });
  });

  it("reaches into arrays and nested objects, keeping the keys", () => {
    const image = { contacts: [{ fullName: "Asha Rao", role: "Sales" }, { fullName: "Ravi" }] };
    expect(maskJson(image, ASHA)).toEqual({
      contacts: [{ fullName: MASKED_TEXT, role: "Sales" }, { fullName: "Ravi" }],
    });
  });

  it("answers the same value when nothing matched, so unchanged rows are not written", () => {
    const image = { name: "Ravi Kumar", phone: "+919000000000", list: ["a", 1, null] };
    expect(maskJson(image, ASHA)).toBe(image);
    expect(maskJson(null, ASHA)).toBeNull();
  });
});
