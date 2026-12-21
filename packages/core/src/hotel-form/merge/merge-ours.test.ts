import { describe, expect, it } from "vitest";

import type { HotelMergeDecisionEntry, HotelReviewDraft } from "../../schemas/hotel-form-merge";
import { fillOurs, withOurs } from "./merge-ours";
import { planMerge } from "./merge-plan";
import { answersOf, CONTACT_ID, inputOf, STORED_CONTACT } from "./merge-test-input";
import type { MergeInput, MergeRow } from "./merge-types";

/*
 * A colleague edits the hotel while its form is reviewed (D-271; plan §4.6): a decision that would write
 * over that edit lapses, one that writes over nothing holds, and nothing about it stands by default.
 */

const ROW = "0190a3b4-0000-7000-8000-0000000000a1";
const ROOM: MergeRow = {
  id: "0190a3b4-0000-7000-8000-0000000000b1",
  name: "Lake Suite",
  fields: { name: "Lake Suite", roomCount: 3 },
  updatedAt: "2026-12-01T10:00:00.123Z",
};
const OTHER_ROOM: MergeRow = { ...ROOM, id: "0190a3b4-0000-7000-8000-0000000000b2", name: "Hall" };
const NIGHTS = "field:minNights";

type Choice = Omit<HotelMergeDecisionEntry, "valueHash">;

const itemOf = (input: MergeInput, key: string) => {
  const item = planMerge(input).items.find((entry) => entry.key === key);
  if (item === undefined) throw new Error(`no item ${key}`);
  return item;
};
const decided = (input: MergeInput, key: string, choice: Choice): HotelReviewDraft => ({
  ...input.draft,
  decisions: {
    ...input.draft.decisions,
    [key]: { ...choice, valueHash: itemOf(input, key).valueHash },
  },
});
/** The input with a draft saved as the API saves it: AMPM's side filled in. */
const saved = (input: MergeInput, draft: HotelReviewDraft): MergeInput => ({
  ...input,
  draft: fillOurs(draft, planMerge({ ...input, draft }).items),
});
const nights = (stored: number | null, given = 12): MergeInput =>
  inputOf({
    answers: answersOf({ booking_terms: { minNights: given } }),
    hotel: { id: ROOM.id, status: "active", fields: { minNights: stored } },
  });
const withNights = (input: MergeInput, stored: number): MergeInput => ({
  ...input,
  hotel: { id: ROOM.id, status: "active", fields: { minNights: stored } },
});

describe("a field a colleague changed", () => {
  it.each<Choice>([{ decision: "take" }, { decision: "edit", value: 10 }])(
    "asks again rather than write over it: $decision",
    (choice) => {
      const input = saved(nights(2), decided(nights(2), NIGHTS, choice));
      expect(itemOf(input, NIGHTS)).toMatchObject({ resolved: choice.decision, isMoved: false });
      const moved = withNights(input, 15);
      expect(itemOf(moved, NIGHTS)).toMatchObject({
        current: 15,
        decision: null,
        resolved: null,
        isMoved: true,
      });
      expect(planMerge(moved).blockers.map((note) => note.code)).toEqual(["undecided"]);
    },
  );

  it("still keeps ours when that was the choice, and has nothing to ask once both agree", () => {
    const input = saved(nights(2), decided(nights(2), NIGHTS, { decision: "keep" }));
    expect(itemOf(withNights(input, 15), NIGHTS)).toMatchObject({
      resolved: "keep",
      isMoved: false,
    });
    const taken = saved(nights(2), decided(nights(2), NIGHTS, { decision: "take" }));
    expect(itemOf(withNights(taken, 12), NIGHTS)).toMatchObject({ isSame: true, isMoved: false });
  });

  it("asks about a value we had none of when they chose", () => {
    const input = saved(nights(null), nights(null).draft);
    expect(itemOf(input, NIGHTS).resolved).toBe("take");
    expect(itemOf(withNights(input, 15), NIGHTS)).toMatchObject({ resolved: null, isMoved: true });
  });

  it("leaves a review saved before this rule as it was", () => {
    const input = nights(2);
    const draft = decided(input, NIGHTS, { decision: "take" });
    expect(itemOf(withNights({ ...input, draft }, 15), NIGHTS).resolved).toBe("take");
  });
});

describe("a room or contact a colleague changed", () => {
  const rooms = (name: string, live: readonly MergeRow[] = [ROOM, OTHER_ROOM], count = 9) =>
    inputOf({
      answers: answersOf({ rooms: { rows: [{ rowId: ROW, name, roomCount: count }] } }),
      rooms: live,
    });
  const KEY = `room:${ROW}`;
  const edited = { ...ROOM, fields: { ...ROOM.fields, roomCount: 5 } };

  it("no longer updates a matched room by default, and holds a room to be skipped", () => {
    const input = saved(rooms("Lake Suite"), rooms("Lake Suite").draft);
    expect(itemOf(input, KEY).resolved).toBe("take");
    expect(itemOf({ ...input, rooms: [edited] }, KEY)).toMatchObject({
      resolved: null,
      isMoved: true,
    });
    const skipped = saved(input, decided(input, KEY, { decision: "keep" }));
    expect(itemOf({ ...skipped, rooms: [edited] }, KEY).resolved).toBe("keep");
  });

  it("does not add back by default a room a colleague took off", () => {
    const input = saved(rooms("Lake Suite"), rooms("Lake Suite").draft);
    expect(itemOf({ ...input, rooms: [] }, KEY)).toMatchObject({ suggested: null, isMoved: true });
  });

  it("watches the room the reviewer named, and forgets it when the hotel answers again", () => {
    const base = rooms("Lakeside");
    const input = saved(base, decided(base, KEY, { decision: "take", rowId: ROOM.id }));
    expect(itemOf(input, KEY)).toMatchObject({ resolved: "take", isMoved: false });
    expect(itemOf({ ...input, rooms: [edited, OTHER_ROOM] }, KEY).isMoved).toBe(true);
    const again = { ...rooms("Lakeside", undefined, 11), draft: input.draft };
    expect(itemOf(again, KEY)).toMatchObject({ decision: null, isMoved: false });
  });

  it("asks again before replacing a primary contact who is not the one it was", () => {
    const base = inputOf({
      answers: answersOf({ contact: { contacts: [{ name: "New Person" }] } }),
      contacts: [STORED_CONTACT],
    });
    const choice = { decision: "create" as const, makePrimary: true };
    const input = saved(base, decided(base, "contact:0", choice));
    expect(itemOf(input, "contact:0")).toMatchObject({ resolved: "create", isMoved: false });
    const other = { ...STORED_CONTACT, id: ROOM.id, name: "Ravi", email: null, phone: null };
    const contacts = [{ ...STORED_CONTACT, isPrimary: false }, other];
    expect(itemOf({ ...input, contacts }, "contact:0")).toMatchObject({
      resolved: null,
      isMoved: true,
    });
    expect(CONTACT_ID).not.toBe(other.id);
  });
});

describe("withOurs", () => {
  const previewOf = (input: MergeInput) => ({
    draft: input.draft,
    items: [...planMerge(input).items],
  });

  it("says what the held preview shows, so an edit made after it is asked about", () => {
    const held = previewOf(nights(2));
    const next = withOurs(held, decided(nights(2), NIGHTS, { decision: "take" }));
    expect(next.ours).toEqual({ [NIGHTS]: itemOf(nights(2), NIGHTS).currentHash });
    expect(itemOf({ ...nights(15), draft: next }, NIGHTS).isMoved).toBe(true);
  });

  it("keeps an item to be chosen again until it is, then takes what is shown now", () => {
    const taken = saved(nights(2), decided(nights(2), NIGHTS, { decision: "take" }));
    const moved = withNights(taken, 15);
    const other = withOurs(previewOf(moved), { ...moved.draft, verify: ["profile"] });
    expect(itemOf({ ...moved, draft: other }, NIGHTS).isMoved).toBe(true);
    const chosen = withOurs(previewOf(moved), decided(moved, NIGHTS, { decision: "take" }));
    expect(itemOf({ ...moved, draft: chosen }, NIGHTS)).toMatchObject({
      resolved: "take",
      isMoved: false,
    });
  });

  it("leaves out an item whose new choice names another room, for the API to fill in", () => {
    const base = inputOf({
      answers: answersOf({ rooms: { rows: [{ rowId: ROW, name: "Lakeside" }] } }),
      rooms: [ROOM, OTHER_ROOM],
    });
    const next = decided(base, `room:${ROW}`, { decision: "take", rowId: ROOM.id });
    expect(withOurs(previewOf(base), next).ours).toEqual({});
  });
});
