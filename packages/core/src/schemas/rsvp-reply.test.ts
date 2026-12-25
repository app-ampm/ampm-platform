import { describe, expect, it } from "vitest";

import { errors } from "../errors";
import { RSVP_NOTICE, RSVP_NOTICE_VERSION } from "./rsvp-notice";
import {
  RSVP_FOOD_REFUSAL,
  rsvpAskRequest,
  rsvpReplyError,
  rsvpReplyRefusal,
  rsvpReplyRefusalOf,
  rsvpReplyRequest,
} from "./rsvp-reply";

const ASHA = "0196a0b0-0000-7000-8000-00000000a001";
const HALDI = "0196a0b0-0000-7000-8000-00000000b001";
const comes = { functionId: HALDI, isComing: true };
const reply = (guest: object = {}, more: object = {}) => ({
  sendId: "0196a0b0-0000-7000-8000-00000000c001",
  noticeVersion: RSVP_NOTICE_VERSION,
  guests: [{ id: ASHA, answers: [comes], dietaryPreference: "veg", ...guest }],
  ...more,
});
const faults = (body: object) =>
  rsvpReplyRequest
    .safeParse(body)
    .error?.issues.map(({ path, message }) => [path.join("."), message]);

describe("a household's reply", () => {
  it("needs the food of whoever comes to anything, and of nobody else (AC-10.7)", () => {
    expect(faults(reply())).toBeUndefined();
    expect(faults(reply({ dietaryPreference: null }))).toEqual([
      ["guests.0.dietaryPreference", RSVP_FOOD_REFUSAL],
    ]);
    const away = { dietaryPreference: null, answers: [{ ...comes, isComing: false }] };
    expect(faults(reply(away))).toBeUndefined();
    const added = [{ firstName: "Tara", answers: [comes] }];
    expect(faults(reply({}, { added }))).toEqual([
      ["added.0.dietaryPreference", RSVP_FOOD_REFUSAL],
    ]);
  });

  it("takes an empty allergy for none", () => {
    const { guests } = rsvpReplyRequest.parse(reply({ allergiesText: "  " }));
    expect(guests[0]).toMatchObject({ allergiesText: null, accessibilityNeeds: null });
  });

  it.each([
    ["the same function twice", reply({ answers: [comes, comes] }), "guests.0.answers"],
    [
      "the same person twice",
      reply({}, { guests: [...reply().guests, ...reply().guests] }),
      "guests",
    ],
    [
      "maybe",
      reply({ answers: [{ functionId: HALDI, isComing: null }] }),
      "guests.0.answers.0.isComing",
    ],
    ["nobody", reply({}, { guests: [] }), "guests"],
  ])("does not take %s", (_what, body, path) => {
    expect(faults(body)?.map(([at]) => at)).toEqual([path]);
  });

  it("has an age for a child alone, and a name for whoever they bring", () => {
    const tara = { firstName: "Tara", answers: [comes], dietaryPreference: "jain" };
    const bring = (more: object) => faults(reply({}, { added: [{ ...tara, ...more }] }));
    expect(bring({ ageBand: "child", age: 8 })).toBeUndefined();
    expect(bring({ age: 30 })?.length).toBeGreaterThan(0);
    expect(bring({ firstName: " " })).toEqual([["added.0.firstName", "Enter their name"]]);
  });
});

describe("why a reply was refused", () => {
  it("is read back from the refusal, and from no other conflict", () => {
    for (const reason of rsvpReplyRefusal.options) {
      const error = rsvpReplyError(reason);
      expect([error.code, rsvpReplyRefusalOf(error)]).toEqual(["conflict", reason]);
    }
    expect(rsvpReplyRefusalOf(errors.conflict("replied"))).toBeNull();
    expect(rsvpReplyRefusalOf(errors.forbidden())).toBeNull();
  });
});

describe("a message to the team", () => {
  it("has words and a way to answer", () => {
    expect(rsvpAskRequest.safeParse({ message: "Dadi can’t come", answerBy: "call" }).success).toBe(
      true,
    );
    expect(rsvpAskRequest.safeParse({ message: " ", answerBy: "call" }).success).toBe(false);
    expect(rsvpAskRequest.safeParse({ message: "Hello" }).success).toBe(false);
  });
});

describe("the guests' privacy notice", () => {
  it("has a version that fits the column, and words in every part", () => {
    expect(RSVP_NOTICE_VERSION).toMatch(/^guest-notice-\d{4}-\d{2}-\d{2}$/);
    for (const { heading, paragraphs } of RSVP_NOTICE) {
      expect([heading, ...paragraphs].every((text) => text.trim().length > 0)).toBe(true);
      expect(paragraphs.length).toBeGreaterThan(0);
    }
  });
});
