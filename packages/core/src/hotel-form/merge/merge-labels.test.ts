import { describe, expect, it } from "vitest";

import { HOTEL_MERGE_FIELDS } from "./merge-fields";
import { hotelMergeFieldLabel, HOTEL_MERGE_FIELD_LABELS } from "./merge-labels";

describe("HOTEL_MERGE_FIELD_LABELS", () => {
  it("names every field a merge may write, and nothing else", () => {
    const fields = HOTEL_MERGE_FIELDS.map((rule) => rule.field).sort();
    expect(Object.keys(HOTEL_MERGE_FIELD_LABELS).sort()).toEqual(fields);
  });

  it("falls back to the column name for a field it does not know", () => {
    expect(hotelMergeFieldLabel("postalCode")).toBe("PIN code");
    expect(hotelMergeFieldLabel("somethingNew")).toBe("somethingNew");
  });
});
