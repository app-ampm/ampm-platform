import {
  GUEST_PHONE_REFUSAL,
  IDENTITY_ERRORS,
  CODE_REFUSAL,
  RSVP_ERRORS,
  RSVP_FOOD_REFUSAL,
  RSVP_LONG_NAME_REFUSAL,
  RSVP_NAME_REFUSAL,
  RSVP_NOTICES,
  RSVP_REPLY_REFUSAL_MESSAGES,
  RSVP_SESSION_REFUSAL_MESSAGES,
  RSVP_TRAVEL_ERRORS,
} from "@ampm/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { reviewSheet } from "./hindi-review";
import { RSVP_COPY } from "./rsvp-copy";

/* The guest pages' words in Hindi (AC-16.4, D-371): nothing left in English, and a sheet for AMPM to read them on. */

const report = vi.hoisted(() => vi.fn());
vi.mock("@/features/errors/error-reporter", () => ({ errorReporter: { report } }));

const { hi } = RSVP_COPY;
const DEVANAGARI = /\p{Script=Devanagari}/u;

afterEach(() => report.mockClear());

describe("the guest pages in Hindi", () => {
  it("says in Hindi whatever the API or a field refuses", () => {
    // Why AMPM’s own team opens one, and that no store is set up, are never said to a guest.
    const { reason: _reason, noStore: _noStore, ...ofGuests } = IDENTITY_ERRORS;
    const guestIdentityErrors = Object.values(ofGuests);
    const refusals = [
      ...Object.values(RSVP_ERRORS),
      ...Object.values(RSVP_REPLY_REFUSAL_MESSAGES),
      ...Object.values(RSVP_SESSION_REFUSAL_MESSAGES),
      ...Object.values(RSVP_TRAVEL_ERRORS),
      ...guestIdentityErrors,
      ...[RSVP_NAME_REFUSAL, RSVP_LONG_NAME_REFUSAL, CODE_REFUSAL],
      ...[RSVP_FOOD_REFUSAL, GUEST_PHONE_REFUSAL],
    ];
    expect(refusals.filter((words) => !DEVANAGARI.test(hi.said(words)))).toEqual([]);
    expect(report).not.toHaveBeenCalled();
  });

  it("shows words nobody has put into Hindi in English, and has them reported", () => {
    expect(hi.said("Something new")).toBe("Something new");
    expect(report).toHaveBeenCalledWith("page", new Error("No Hindi for: Something new"));
  });

  it("counts people together as Hindi does", () => {
    expect([1, 2, 5, 7].map(hi.coming.all)).toEqual(["आ रहे हैं", "दोनों", "पाँचों", "सभी 7"]);
    expect(hi.coming.some(2, 4)).toBe("4 में से 2");
    const list = (count: number, of: number) => hi.done.onTheList(count, of);
    expect([list(1, 1), list(1, 3), list(3, 3), list(2, 3)]).toEqual([
      "आपका नाम सूची में है।",
      "आप में से एक का नाम सूची में है।",
      "आप तीनों के नाम सूची में हैं।",
      "आप में से 2 के नाम सूची में हैं।",
    ]);
  });

  it("has the privacy notice part for part, under a version of its own", () => {
    const shape = ({ parts }: (typeof RSVP_NOTICES)["en"]) =>
      parts.map(({ paragraphs }) => paragraphs.length);
    expect(shape(RSVP_NOTICES.hi)).toEqual(shape(RSVP_NOTICES.en));
    expect(RSVP_NOTICES.hi.version).not.toBe(RSVP_NOTICES.en.version);
    expect(RSVP_NOTICES.hi.version.length).toBeLessThanOrEqual(40);
  });

  // After a change of the words: pnpm --filter web exec vitest run rsvp-copy -u
  it("is written out beside the English for AMPM to read", async () => {
    await expect(reviewSheet()).toMatchFileSnapshot("../../../../../docs/guest-pages-hindi.md");
  });
});
