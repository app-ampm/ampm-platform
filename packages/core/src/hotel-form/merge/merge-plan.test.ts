import { describe, expect, it } from "vitest";

import { HOTEL_MERGE_COLUMNS, HOTEL_MERGE_NEVER_WRITES } from "./merge-fields";
import { planMerge } from "./merge-plan";
import { answersOf, CONTACT_ID, inputOf, STORED_CONTACT } from "./merge-test-input";
import type { MergeInput } from "./merge-types";
import { mergeWrites } from "./merge-writes";

const HOTEL_ID = "0190a3b4-0000-7000-8000-0000000000aa";
const itemOf = (input: MergeInput, key: string) =>
  planMerge(input).items.find((item) => item.key === key);
const codesOf = (input: MergeInput) => planMerge(input).blockers.map((blocker) => blocker.code);

describe("planMerge: fields", () => {
  it("never plans a column on the never-write list", () => {
    for (const column of HOTEL_MERGE_NEVER_WRITES)
      expect(HOTEL_MERGE_COLUMNS).not.toContain(column);
  });

  it("takes the hotel's value by default where AMPM has none, and skips a blank answer", () => {
    const input = inputOf({
      answers: answersOf({ property: { city: "Udaipur", locality: "  " } }),
    });
    expect(itemOf(input, "field:city")).toMatchObject({ suggested: "take", resolved: "take" });
    expect(itemOf(input, "field:locality")).toBeUndefined();
    expect(codesOf(input)).toEqual([]);
  });

  it("asks for a decision where the values differ, and has nothing to decide where they agree", () => {
    const input = inputOf({
      answers: answersOf({ property: { city: "Udaipur", locality: "Old City" } }),
      hotel: { id: "h", status: "active", fields: { city: "Jaipur", locality: " Old  City " } },
    });
    expect(itemOf(input, "field:city")).toMatchObject({
      isSame: false,
      resolved: null,
      options: ["keep", "take", "edit"],
    });
    expect(itemOf(input, "field:locality")).toMatchObject({ isSame: true, options: [] });
    expect(codesOf(input)).toEqual(["undecided"]);
  });

  it("gives an identity field no default even on an empty catalogue", () => {
    const input = inputOf({
      answers: answersOf({ property: { website: "https://lake.example" } }),
    });
    expect(itemOf(input, "field:website")).toMatchObject({ isIdentity: true, suggested: null });
  });

  it("makes client free text edit-only, and flags contact details in it", () => {
    const answers = answersOf({ property: { description: "Call us on +91 98765 43210" } });
    const item = itemOf(inputOf({ answers }), "field:descriptionClient");
    expect(item).toMatchObject({
      isEditOnly: true,
      options: ["keep", "edit"],
      suggested: null,
      flags: ["phone"],
    });
    expect(planMerge(inputOf({ answers })).warnings.map((warning) => warning.code)).toContain(
      "contact_details",
    );
  });

  it("keeps a decision made on the value now submitted, and resets one made on an older value", () => {
    const answers = answersOf({ property: { city: "Udaipur" } });
    const hotel = { id: "h", status: "active" as const, fields: { city: "Jaipur" } };
    const valueHash = itemOf(inputOf({ answers, hotel }), "field:city")?.valueHash ?? "";
    const decided = {
      decisions: { "field:city": { decision: "take" as const, valueHash } },
      verify: [],
    };
    expect(itemOf(inputOf({ answers, hotel, draft: decided }), "field:city")?.resolved).toBe(
      "take",
    );
    const resubmitted = answersOf({ property: { city: "Udaipur East" } });
    expect(
      itemOf(inputOf({ answers: resubmitted, hotel, draft: decided }), "field:city")?.resolved,
    ).toBeNull();
  });

  it("refuses an edit whose value does not fit the field", () => {
    const answers = answersOf({ rooms: { totalRooms: 40 } });
    const hotel = { id: "h", status: "active" as const, fields: { totalRooms: 38 } };
    const valueHash = itemOf(inputOf({ answers, hotel }), "field:totalRooms")?.valueHash ?? "";
    const draft = {
      decisions: { "field:totalRooms": { decision: "edit" as const, valueHash, value: "forty" } },
      verify: [],
    };
    expect(itemOf(inputOf({ answers, hotel, draft }), "field:totalRooms")?.resolved).toBeNull();
  });
});

describe("planMerge: 7.5 and new hotels", () => {
  const answers = answersOf({ property: { city: "Udaipur" }, booking_terms: { minNights: 2 } });

  it("holds back an active hotel's client fields after a No, until a reason is given", () => {
    expect(codesOf(inputOf({ answers, photoPermission: "no" }))).toEqual(["needs_override"]);
    const draft = {
      decisions: {},
      verify: [],
      overrideReason: "Confirmed on the phone with the GM",
    };
    expect(codesOf(inputOf({ answers, photoPermission: "no", draft }))).toEqual([]);
  });

  it("lets a No merge into a draft hotel, and internal fields into an active one", () => {
    expect(
      codesOf(
        inputOf({
          answers,
          photoPermission: "no",
          hotel: { id: "h", status: "draft", fields: {} },
        }),
      ),
    ).toEqual([]);
    const internalOnly = answersOf({ booking_terms: { minNights: 2 } });
    expect(codesOf(inputOf({ answers: internalOnly, photoPermission: "none" }))).toEqual([]);
  });

  it("needs a name, a destination and a free web address for a new hotel", () => {
    const input = inputOf({
      hotel: null,
      answers,
      newHotelChecks: { hasDestination: false, isSlugTaken: true },
    });
    expect(codesOf(input)).toEqual(["no_destination", "slug_taken", "no_name"]);
  });
});

describe("planMerge: contacts", () => {
  const contactAnswers = (email: string) =>
    answersOf({
      contact: {
        contacts: [{ name: "Asha Rao", role: "Sales manager", phone: "0141 234 5678", email }],
      },
    });

  it("matches a stored contact, and has nothing to decide when nothing changed", () => {
    const input = inputOf({
      answers: contactAnswers("Asha@LakeHotel.example"),
      contacts: [STORED_CONTACT],
    });
    expect(itemOf(input, "contact:0")).toMatchObject({
      isSame: true,
      match: { by: "email", ids: [CONTACT_ID] },
    });
  });

  it("needs a recorded confirmation before changing a stored contact's email", () => {
    const answers = answersOf({
      contact: { contacts: [{ name: "Asha Rao", email: "asha.rao@gmail.example" }] },
    });
    const base = inputOf({ answers, contacts: [STORED_CONTACT] });
    const valueHash = itemOf(base, "contact:0")?.valueHash ?? "";
    const draft = {
      decisions: { "contact:0": { decision: "take" as const, valueHash } },
      verify: [],
    };
    expect(itemOf({ ...base, draft }, "contact:0")).toMatchObject({
      needsConfirmation: true,
      isConfirmed: false,
    });
    expect(codesOf({ ...base, draft })).toEqual(["unconfirmed"]);
    const confirmations = [{ itemKey: "contact:0", valueHash }];
    expect(codesOf({ ...base, draft, confirmations })).toEqual([]);
  });

  it("adds a new hotel's contacts with no confirmation, and refuses two primaries", () => {
    const answers = answersOf({ contact: { contacts: [{ name: "A" }, { name: "B" }] } });
    const base = inputOf({
      hotel: null,
      answers: answersOf({
        property: { name: "Lake" },
        contact: { contacts: [{ name: "A" }, { name: "B" }] },
      }),
    });
    const nameHash = itemOf(base, "field:name")?.valueHash ?? "";
    const hashes = [0, 1].map((n) => itemOf(base, `contact:${n}`)?.valueHash ?? "");
    const decisions = {
      "field:name": { decision: "take" as const, valueHash: nameHash },
      "contact:0": { decision: "create" as const, valueHash: hashes[0] ?? "", makePrimary: true },
      "contact:1": { decision: "create" as const, valueHash: hashes[1] ?? "", makePrimary: true },
    };
    expect(itemOf({ ...base, answers: base.answers }, "contact:0")).toMatchObject({
      resolved: "create",
      needsConfirmation: false,
    });
    expect(codesOf({ ...base, draft: { decisions, verify: [] } })).toEqual(["two_primaries"]);
    expect(answers.contact.answers.contacts).toHaveLength(2);
  });
});

describe("planMerge: the star category", () => {
  const starred = (given: string, stored: string | null) =>
    itemOf(
      inputOf({
        answers: answersOf({ property: { starCategory: given } }),
        hotel: { id: HOTEL_ID, status: "active", fields: { starCategory: stored } },
      }),
      "field:starCategory",
    );

  it("takes a plain rating as the catalogue's number, and a category with words of its own as given", () => {
    expect(starred("5 star", null)).toMatchObject({ incoming: "5", resolved: "take" });
    expect(starred("5 star deluxe", null)).toMatchObject({ incoming: "5 star deluxe" });
    expect(starred("Heritage", null)).toMatchObject({ incoming: "Heritage" });
  });

  it("is the same as ours however ours is written, and asks when the rating differs", () => {
    expect(starred("5 star", "5")).toMatchObject({ isSame: true });
    expect(starred("5 star", "5 star")).toMatchObject({ isSame: true });
    expect(starred("5 star", "4")).toMatchObject({ isSame: false, resolved: null });
  });
});

describe("planMerge: files and the plan hash", () => {
  const file = {
    id: "0190a3b4-0000-7000-8000-0000000000f1",
    slot: "fact_sheet" as const,
    rowId: null,
    kind: "pdf" as const,
    sizeBytes: 1000,
    sha256: "b".repeat(64),
    caption: null,
    name: "Fact sheet.pdf",
    isDocument: true,
    documentId: "0190a3b4-0000-7000-8000-0000000000d1",
    mediaId: null,
    isRemoved: false,
    isAdopted: false,
  };

  it("lists each kept document to adopt or decline, and leaves out photos and removed files", () => {
    const photo = {
      ...file,
      id: "0190a3b4-0000-7000-8000-0000000000f2",
      slot: "photo_property" as const,
      isDocument: false,
    };
    const removed = { ...file, id: "0190a3b4-0000-7000-8000-0000000000f3", isRemoved: true };
    const plan = planMerge(inputOf({ files: [file, photo, removed] }));
    expect(plan.items.map((item) => item.key)).toEqual([`file:${file.id}`]);
    expect(plan.blockers.map((blocker) => blocker.code)).toEqual(["undecided"]);
  });

  it("asks nothing about a file an earlier merge filed on the hotel, whatever was decided then", () => {
    const adopted = { ...file, isAdopted: true };
    const key = `file:${file.id}`;
    const valueHash = itemOf(inputOf({ files: [file] }), key)?.valueHash ?? "";
    const decisions = { [key]: { decision: "decline" as const, valueHash } };
    const input = { ...inputOf({ files: [adopted] }), draft: { decisions, verify: [] } };
    const plan = planMerge(input);
    expect(plan.items.find((item) => item.key === key)).toMatchObject({
      isSame: true,
      current: { name: "Fact sheet.pdf" },
      options: [],
      resolved: null,
    });
    expect(plan.blockers).toEqual([]);
    expect(mergeWrites(plan.items, input).files).toEqual([]);
  });

  it("changes the plan hash when a decision or the catalogue changes", () => {
    const input = inputOf({ files: [file] });
    const valueHash = itemOf(input, `file:${file.id}`)?.valueHash ?? "";
    const adopted = {
      decisions: { [`file:${file.id}`]: { decision: "adopt" as const, valueHash } },
      verify: [],
    };
    const first = planMerge({ ...input, draft: adopted });
    expect(first.blockers).toEqual([]);
    expect(planMerge({ ...input, draft: adopted }).planHash).toBe(first.planHash);
    expect(planMerge(input).planHash).not.toBe(first.planHash);
    const edited = { ...input, draft: adopted, contacts: [STORED_CONTACT] };
    expect(planMerge(edited).planHash).not.toBe(first.planHash);
    expect(planMerge(edited).seen.contacts).toEqual([
      { id: CONTACT_ID, updatedAt: STORED_CONTACT.updatedAt },
    ]);
  });
});
