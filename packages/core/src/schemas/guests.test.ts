import { describe, expect, it } from "vitest";

import { guestNeedsRequest, guestNotesRequest, householdNeeds } from "./guest-private";
import { guestSettingsRequest } from "./guest-settings";
import {
  CHILD_AGE_REFUSAL,
  GUEST_EMAIL_REFUSAL,
  GUEST_PHONE_REFUSAL,
  guestCountsQuery,
  guestCreateRequest,
  guestListItem,
  guestListQuery,
  guestUpdateRequest,
} from "./guests";
import { householdCreateRequest, householdUpdateRequest, HOUSEHOLD_GUESTS_MAX } from "./households";

const ID = "0192f3a0-7d3e-7b1a-9c2f-3a6b8d1e4f50";
const messages = (parsed: { error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  parsed.error?.issues.map(({ path, message }) => [path.join("."), message]);

describe("a guest, as requests carry one (D-354)", () => {
  it("needs a first name alone, and is an adult asked to nothing, whom AMPM knows nothing else of", () => {
    expect(guestCreateRequest.parse({ firstName: " Asha " })).toEqual({
      salutation: null,
      firstName: "Asha",
      lastName: null,
      relationToCouple: null,
      ageBand: "adult",
      age: null,
      phone: null,
      whatsappNumber: null,
      email: null,
      city: null,
      country: null,
      dietaryPreference: null,
      specialRequests: null,
      functionIds: [],
    });
    expect(guestCreateRequest.safeParse({ firstName: " " }).success).toBe(false);
  });

  it("keeps both numbers in full and the email in small letters, and says what is wrong with one", () => {
    const people = { phone: "98200 11223", whatsappNumber: "+44 20 7946 0958" };
    expect(
      guestCreateRequest.parse({ firstName: "Asha", ...people, email: "Asha@Example.com" }),
    ).toMatchObject({
      phone: "+919820011223",
      whatsappNumber: "+442079460958",
      email: "asha@example.com",
    });
    expect(
      messages(guestUpdateRequest.safeParse({ phone: "12", whatsappNumber: "x", email: "asha" })),
    ).toEqual([
      ["phone", GUEST_PHONE_REFUSAL],
      ["whatsappNumber", GUEST_PHONE_REFUSAL],
      ["email", GUEST_EMAIL_REFUSAL],
    ]);
  });

  it("gives an age to a child alone, from 1 to 17", () => {
    const child = { firstName: "Tuhin", ageBand: "child" };
    expect(guestCreateRequest.parse({ ...child, age: 17 }).age).toBe(17);
    expect(guestCreateRequest.parse(child).age).toBeNull();
    for (const age of [0, 18, 7.5]) {
      expect(guestCreateRequest.safeParse({ ...child, age }).success, String(age)).toBe(false);
    }
    for (const ageBand of ["adult", "infant"]) {
      const parsed = guestCreateRequest.safeParse({ ...child, ageBand, age: 1 });
      expect(messages(parsed)).toEqual([["age", CHILD_AGE_REFUSAL]]);
    }
  });

  it("refuses what is not a guest's own to send, and a change of nothing", () => {
    for (const extra of [
      { allergiesText: "Peanuts" },
      { internalNotes: "x" },
      { status: "confirmed" },
      { source: "import" },
    ]) {
      expect(guestUpdateRequest.safeParse({ firstName: "Asha", ...extra }).success).toBe(false);
      expect(guestCreateRequest.safeParse({ firstName: "Asha", ...extra }).success).toBe(false);
    }
    expect(guestUpdateRequest.safeParse({}).success).toBe(false);
    // Somebody is always the main contact: it passes on, and is never only taken away.
    expect(guestUpdateRequest.safeParse({ isPrimary: true }).success).toBe(true);
    expect(guestUpdateRequest.safeParse({ isPrimary: false }).success).toBe(false);
  });
});

describe("the guests in lists", () => {
  it("come 50 at a time by name, unless asked otherwise", () => {
    expect(guestListQuery.parse({})).toEqual({ limit: 50, sort: "name" });
    expect(guestListQuery.safeParse({ cursor: "Kapoor" }).success).toBe(false);
    expect(guestListQuery.safeParse({ attendance: "maybe" }).success).toBe(false);
  });

  it("are counted on every side at once, so the counts take none", () => {
    expect(guestCountsQuery.parse({ side: "bride", tier: "VIP" })).toEqual({ tier: "VIP" });
  });

  it("have no room for what few people read", () => {
    const fields = Object.keys(guestListItem.shape);
    for (const secret of ["allergiesText", "accessibilityNeeds", "internalNotes"]) {
      expect(fields).not.toContain(secret);
    }
  });
});

describe("a household, as requests carry one (D-354)", () => {
  const asha = { firstName: "Asha" };

  it("starts in English with nobody to add, and always has somebody", () => {
    expect(
      householdCreateRequest.parse({ name: "Sen family", side: "both", guests: [asha] }),
    ).toMatchObject({
      tier: null,
      language: "en",
      maxAdditionalGuests: 0,
      invitedByContactId: null,
    });
    const people = (count: number) =>
      householdCreateRequest.safeParse({
        name: "Sen",
        side: "both",
        guests: Array.from({ length: count }, () => asha),
      }).success;
    expect([0, 1, HOUSEHOLD_GUESTS_MAX, HOUSEHOLD_GUESTS_MAX + 1].map(people)).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });

  it("is changed without its people, who change one by one", () => {
    expect(householdUpdateRequest.parse({ tier: " " })).toEqual({ tier: null });
    expect(householdUpdateRequest.safeParse({ guests: [asha] }).success).toBe(false);
    expect(householdUpdateRequest.safeParse({ maxAdditionalGuests: 21 }).success).toBe(false);
    expect(householdUpdateRequest.safeParse({}).success).toBe(false);
  });
});

describe("a guest's private parts and how a wedding asks (AC-10.7, D-354)", () => {
  it("are whole: what is left empty is cleared, and nothing may be left out", () => {
    const was = { allergiesText: null, accessibilityNeeds: "A wheelchair" };
    const needs = { allergiesText: " Peanuts ", accessibilityNeeds: "", was };
    expect(guestNeedsRequest.parse(needs)).toEqual({
      allergiesText: "Peanuts",
      accessibilityNeeds: null,
      was,
    });
    expect(guestNeedsRequest.safeParse({ allergiesText: "Peanuts", was }).success).toBe(false);
    expect(guestNeedsRequest.safeParse({ ...needs, was: undefined }).success).toBe(false);
    expect(guestNotesRequest.safeParse({}).success).toBe(false);
  });

  it("never carry one beside the other", () => {
    const needs = { guestId: ID, allergiesText: "Peanuts", accessibilityNeeds: null };
    expect(householdNeeds.safeParse({ guests: [needs] }).success).toBe(true);
    const both = { guests: [{ ...needs, internalNotes: "x" }] };
    expect(householdNeeds.safeParse(both).success).toBe(false);
  });

  it("take a day, a number and hours to ring", () => {
    const settings = {
      replyBy: "2027-10-01",
      rsvpPhone: "98200 11223",
      rsvpHours: " 10 am to 7 pm ",
      asksTravel: true,
      asksRooms: false,
      asksIdentity: false,
      isShownToFamily: true,
    };
    expect(guestSettingsRequest.parse(settings)).toEqual({
      ...settings,
      rsvpPhone: "+919820011223",
      rsvpHours: "10 am to 7 pm",
    });
    expect(guestSettingsRequest.safeParse({ ...settings, replyBy: "1 October" }).success).toBe(
      false,
    );
  });
});
