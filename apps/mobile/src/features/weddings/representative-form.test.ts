import { errors, type WeddingFamilyOption } from "@ampm/core";

import {
  EMPTY_DRAFT,
  fieldsNeeded,
  onlySide,
  refusedFields,
  representativeRequest,
  sideOfRelation,
  SOMEONE_NEW,
  withPerson,
} from "./representative-form";

const BOTH = ["bride", "groom"] as const;

const person = (overrides: Partial<WeddingFamilyOption> = {}): WeddingFamilyOption => ({
  contactId: "018f0000-0000-7000-8000-0000000f0001",
  name: "Rakesh Sharma",
  relation: "Father of the bride",
  email: "rakesh@example.com",
  phone: null,
  signIn: "none",
  ...overrides,
});

describe("sideOfRelation", () => {
  it.each([
    ["Father of the bride", "bride"],
    ["Groom", "groom"],
    ["Bridegroom", "groom"],
    ["Family friend", null],
  ])("reads %s as %s", (relation, side) => {
    expect(sideOfRelation(relation, BOTH)).toBe(side);
  });

  it("offers no side that is taken", () => {
    expect(sideOfRelation("Father of the bride", ["groom"])).toBeNull();
    expect(onlySide(["groom"])).toBe("groom");
    expect(onlySide(BOTH)).toBeNull();
  });
});

describe("fieldsNeeded", () => {
  it("asks only for what AMPM does not have", () => {
    const needs = (who: WeddingFamilyOption) => fieldsNeeded({ ...EMPTY_DRAFT, who });
    expect(needs(person())).toEqual({ identity: false, email: false, phone: true });
    expect(needs(person({ email: null }))).toMatchObject({ email: true, phone: true });
    // One who signs in already needs neither.
    expect(needs(person({ signIn: "active" }))).toMatchObject({ email: false, phone: false });
    expect(fieldsNeeded({ ...EMPTY_DRAFT, who: SOMEONE_NEW })).toEqual({
      identity: true,
      email: true,
      phone: true,
    });
  });
});

describe("representativeRequest", () => {
  it("sends the person chosen, their side and what was missing", () => {
    const who = person();
    const draft = { ...withPerson(EMPTY_DRAFT, who, BOTH), phone: "98765 43210", email: "stale" };
    expect(representativeRequest(draft)).toEqual({
      ok: true,
      body: {
        kind: "contact",
        contactId: who.contactId,
        clientSide: "bride",
        phone: "+919876543210",
      },
    });
  });

  it("says beside each field what is missing", () => {
    expect(representativeRequest(EMPTY_DRAFT)).toEqual({
      ok: false,
      errors: { who: "Choose who it is", clientSide: "Choose which side they speak for" },
    });
    const someone = representativeRequest(withPerson(EMPTY_DRAFT, SOMEONE_NEW, BOTH));
    expect(someone.ok ? [] : Object.keys(someone.errors).sort()).toEqual([
      "clientSide",
      "email",
      "name",
      "phone",
      "relation",
    ]);
  });
});

describe("refusedFields", () => {
  it("puts what the API refused beside its field, and leaves the rest to a notice", () => {
    const refused = errors.validation([
      { path: "contactId", message: "Choose one of this client’s people" },
      { path: "phone", message: "Someone else already signs in with this mobile" },
    ]);
    expect(refusedFields(refused)).toEqual({
      who: "Choose one of this client’s people",
      phone: "Someone else already signs in with this mobile",
    });
    expect(refusedFields(errors.conflict("This wedding is closed"))).toBeNull();
    expect(refusedFields(new Error("offline"))).toBeNull();
  });
});
