import { RSVP_NOTICE_VERSION, rsvpReplyRequest } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { comersOf, peopleOf, unfedOf } from "./people";
import { replyOf } from "./reply";
import {
  afterSending,
  EMPTY_DRAFT,
  hasAnswers,
  withAnswer,
  withBrought,
  withFood,
  withNeeds,
  withoutBrought,
  type RsvpDraft,
} from "./rsvp-draft";
import { HOUSEHOLD, MEERA, MEHENDI, ROHAN, SANGEET } from "./rsvp.test-utils";

/* A reply from its answers to what is sent (AC-10.1, AC-10.4, AC-26.1; D-369). */

const SEND = "0192f1a0-0000-7000-8000-0000000000aa";
const SEND_AS = { sendId: SEND, noticeVersion: RSVP_NOTICE_VERSION };
const PRIYA = { id: "priya", name: "Priya  Anand Nair", ageBand: "adult" } as const;

/** Rohan eats, comes to the sangeet alone and is allergic to peanuts; Priya comes along. */
const answered: RsvpDraft = [
  (from: RsvpDraft) => withAnswer(from, { guestId: ROHAN, functionId: MEHENDI, isComing: false }),
  (from: RsvpDraft) => withFood(from, ROHAN, "jain"),
  (from: RsvpDraft) => withNeeds(from, ROHAN, { allergies: "  Peanuts " }),
  (from: RsvpDraft) => withBrought(from, PRIYA),
  (from: RsvpDraft) => withFood(from, PRIYA.id, "veg"),
].reduce((from, change) => change(from), EMPTY_DRAFT);

describe("a reply", () => {
  it("answers for everybody the invitation names, and for whom they bring", () => {
    const reply = replyOf(HOUSEHOLD, answered, SEND_AS);
    expect(rsvpReplyRequest.safeParse(reply).success).toBe(true);
    expect(reply).toEqual({
      sendId: SEND,
      noticeVersion: RSVP_NOTICE_VERSION,
      guests: [
        {
          id: ROHAN,
          answers: [
            { functionId: MEHENDI, isComing: false },
            { functionId: SANGEET, isComing: true },
          ],
          dietaryPreference: "jain",
          allergiesText: "Peanuts",
          accessibilityNeeds: null,
        },
        { id: MEERA, answers: [{ functionId: SANGEET, isComing: false }] },
      ],
      added: [
        {
          firstName: "Priya",
          lastName: "Anand Nair",
          ageBand: "adult",
          answers: [
            { functionId: MEHENDI, isComing: true },
            { functionId: SANGEET, isComing: true },
          ],
          dietaryPreference: "veg",
          allergiesText: null,
          accessibilityNeeds: null,
        },
      ],
      takesWhatsapp: false,
      travel: null,
    });
  });

  it("sends no food or needs of somebody who comes to nothing, whatever was written before", () => {
    const off = [MEHENDI, SANGEET].reduce(
      (from, functionId) => withAnswer(from, { guestId: ROHAN, functionId, isComing: false }),
      answered,
    );
    const [rohan] = replyOf(HOUSEHOLD, off, SEND_AS).guests;
    expect(Object.keys(rohan ?? {})).toEqual(["id", "answers"]);
  });

  it("knows who comes, and who of them hasn’t said what they eat", () => {
    const people = peopleOf(HOUSEHOLD, withBrought(EMPTY_DRAFT, PRIYA));
    expect(comersOf(people).map(({ name }) => name)).toEqual(["Rohan", PRIYA.name]);
    expect(unfedOf(people)).toHaveLength(2);
    expect(unfedOf(peopleOf(HOUSEHOLD, answered))).toEqual([]);
  });
});

describe("the answers", () => {
  it("are another reply after any change, and the same one until then (AC-26.1)", () => {
    const sent = { ...answered, sendId: SEND };
    const { ask } = EMPTY_DRAFT;
    expect({ ...sent, ask: { ...ask, message: "A question" } }.sendId).toBe(SEND);
    for (const changed of [
      withAnswer(sent, { guestId: ROHAN, functionId: SANGEET, isComing: false }),
      withFood(sent, ROHAN, "veg"),
      withNeeds(sent, ROHAN, { help: "A wheelchair" }),
      withBrought(sent, { ...PRIYA, id: "other" }),
      withoutBrought(sent, PRIYA.id),
    ])
      expect(changed.sendId).toBeNull();
  });

  it("go with the person who is taken off", () => {
    const without = withoutBrought(answered, PRIYA.id);
    expect(without.brought).toEqual([]);
    expect(Object.keys(without.food)).toEqual([ROHAN]);
  });

  it("go once the reply is sent; who they are and a message begun stay", () => {
    const who = { name: "Rohan Kapoor", phone: "98200 14522" };
    const ask = { message: "Is there a lift?", answerBy: "call" } as const;
    expect(hasAnswers(answered)).toBe(true);
    const after = afterSending({ ...answered, who, ask, sendId: SEND });
    expect(after).toEqual({ ...EMPTY_DRAFT, who, ask });
    expect(hasAnswers(after)).toBe(false);
  });
});
