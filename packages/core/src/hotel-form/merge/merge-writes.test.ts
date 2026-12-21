import { describe, expect, it } from "vitest";

import { planMerge } from "./merge-plan";
import { answersOf, CONTACT_ID, inputOf, STORED_CONTACT } from "./merge-test-input";
import { textFlags } from "./merge-text-flags";
import type { MergeInput } from "./merge-types";
import { mergeWrites } from "./merge-writes";

/** Decides every open item of a plan the given way, on the value it was planned on. */
function decideAll(input: MergeInput, decision: "take" | "keep"): MergeInput {
  const decisions = Object.fromEntries(
    planMerge(input)
      .items.filter((item) => !item.isSame && item.options.includes(decision))
      .map((item) => [item.key, { decision, valueHash: item.valueHash }]),
  );
  return { ...input, draft: { decisions, verify: [] } };
}

describe("mergeWrites", () => {
  it("writes the taken fields, settles an area in sq ft, and logs a Keep with the value kept", () => {
    const input = decideAll(
      inputOf({
        answers: answersOf({
          property: { city: "Udaipur" },
          venues: { totalEventSpace: { value: 1000, unit: "sqft" } },
        }),
        hotel: { id: "h", status: "draft", fields: { city: "Jaipur", totalEventSpaceSqm: 80 } },
      }),
      "take",
    );
    const writes = mergeWrites(planMerge(input).items, input);
    expect(writes.hotel).toEqual({
      city: "Udaipur",
      totalEventSpaceSqm: 93,
      totalEventSpaceSqft: 1000,
    });
    const kept = mergeWrites(
      planMerge(decideAll({ ...input, draft: { decisions: {}, verify: [] } }, "keep")).items,
      input,
    );
    expect(kept.hotel).toEqual({});
    expect(kept.fieldChanges).toContainEqual({
      field: "city",
      decision: "keep",
      audience: "client",
      before: "Jaipur",
      after: "Jaipur",
    });
  });

  it("writes an edited value instead of the hotel's", () => {
    const input = inputOf({ answers: answersOf({ property: { description: "Lakeside rooms" } }) });
    const item = planMerge(input).items[0];
    const draft = {
      decisions: {
        "field:descriptionClient": {
          decision: "edit" as const,
          valueHash: item?.valueHash ?? "",
          value: "Rooms by the lake",
        },
      },
      verify: [],
    };
    expect(mergeWrites(planMerge({ ...input, draft }).items, input).hotel).toEqual({
      descriptionClient: "Rooms by the lake",
    });
  });

  it("updates a matched contact and names the address to tell when its email changes", () => {
    const answers = answersOf({
      contact: { contacts: [{ name: "Asha Rao", email: "asha.rao@mail.example" }] },
    });
    const input = decideAll(inputOf({ answers, contacts: [STORED_CONTACT] }), "take");
    const [write] = mergeWrites(planMerge(input).items, input).contacts;
    expect(write).toMatchObject({
      decision: "take",
      contactId: CONTACT_ID,
      previousEmail: STORED_CONTACT.email,
      values: { name: "Asha Rao", email: "asha.rao@mail.example", phone: null },
    });
  });

  it("adopts and declines files by id", () => {
    const file = {
      id: "0190a3b4-0000-7000-8000-0000000000f1",
      slot: "food_menu" as const,
      rowId: null,
      kind: "pdf" as const,
      sizeBytes: 10,
      sha256: "c".repeat(64),
      caption: null,
      name: "Menu.pdf",
      isDocument: true,
      documentId: "0190a3b4-0000-7000-8000-0000000000d1",
      mediaId: null,
      isRemoved: false,
      isAdopted: false,
    };
    const input = inputOf({ files: [file] });
    const valueHash = planMerge(input).items[0]?.valueHash ?? "";
    const draft = {
      decisions: { [`file:${file.id}`]: { decision: "decline" as const, valueHash } },
      verify: [],
    };
    expect(mergeWrites(planMerge({ ...input, draft }).items, input).files).toEqual([
      { fileId: file.id, slot: "food_menu", isAdopted: false },
    ]);
  });
});

describe("mergeWarnings", () => {
  it("warns of implausible drive times, a long stay, an old fact sheet and rooms that do not add up", () => {
    const answers = answersOf({
      property: { airport: { km: 200, minutes: 30 } },
      booking_terms: { minNights: 10 },
      fact_sheet_media: { factSheetAsOf: "2025-01" },
      rooms: {
        totalRooms: 50,
        rows: [{ rowId: "0190a3b4-0000-7000-8000-0000000000c1", name: "Deluxe", roomCount: 20 }],
      },
    });
    const codes = planMerge(inputOf({ answers })).warnings.map((warning) => warning.code);
    expect(codes).toEqual(["drive_speed", "min_nights", "fact_sheet_age", "total_rooms"]);
  });
});

describe("textFlags", () => {
  it("finds phones, emails and links, and nothing in plain text", () => {
    expect(textFlags("Mail sales@lake.example or see www.lake.example")).toEqual(["email", "url"]);
    expect(textFlags("Call 0294 252 8016")).toEqual(["phone"]);
    expect(textFlags("A lakeside palace with 40 rooms")).toEqual([]);
  });
});
