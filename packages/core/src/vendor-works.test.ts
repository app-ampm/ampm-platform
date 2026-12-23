import { describe, expect, it } from "vitest";

import type { VendorAssignmentStatus } from "./schemas/vendor-options";
import {
  unconfirmedWorks,
  vendorsToRemindOf,
  vendorsUndecided,
  vendorWorkKey,
} from "./vendor-works";

const PHOTOS = { id: "photos" };
const DECOR = { id: "decor" };
const SANGEET = { id: "sangeet" };
/** Midday in India on the 23rd. */
const NOW = new Date("2026-12-23T06:30:00.000Z");
const YESTERDAY = "2026-12-22T06:30:00.000Z";

const asked = (
  status: VendorAssignmentStatus = "option",
  extra: Partial<Parameters<typeof vendorsToRemindOf>[0][number]> = {},
) => ({
  category: PHOTOS,
  function: null,
  status,
  presentedAt: YESTERDAY,
  remindedAt: null,
  ...extra,
});

describe("what a vendor was offered for", () => {
  it("is the kind of work and the function it is for", () => {
    const whole = vendorWorkKey({ category: PHOTOS, function: null });
    expect(vendorWorkKey(asked())).toBe(whole);
    expect(vendorWorkKey({ category: PHOTOS, function: SANGEET })).not.toBe(whole);
    expect(vendorWorkKey({ category: DECOR, function: null })).not.toBe(whole);
  });
});

describe("vendorsUndecided", () => {
  it("has those they were sent and neither chose nor turned down", () => {
    const open = [asked(), asked("shortlisted")];
    const rest = [asked("declined"), asked("cancelled"), asked("option", { presentedAt: null })];
    expect(vendorsUndecided([...open, ...rest])).toEqual(open);
  });

  it("has none for a work somebody was chosen for, and still those for another", () => {
    const other = asked("option", { function: SANGEET });
    for (const status of ["selected", "contracted", "delivering", "completed"] as const) {
      expect(vendorsUndecided([asked(), asked(status), other]), status).toEqual([other]);
    }
  });
});

describe("vendorsToRemindOf", () => {
  it("leaves out what was sent or brought up today, by India's calendar", () => {
    const today = "2026-12-22T18:30:00.000Z";
    const lastNight = "2026-12-22T18:29:00.000Z";
    expect(vendorsToRemindOf([asked("option", { presentedAt: today })], NOW)).toEqual([]);
    expect(vendorsToRemindOf([asked("option", { remindedAt: today })], NOW)).toEqual([]);
    expect(vendorsToRemindOf([asked("option", { remindedAt: lastNight })], NOW)).toHaveLength(1);
  });

  it("never brings up a work that is settled", () => {
    expect(vendorsToRemindOf([asked(), asked("selected")], NOW)).toEqual([]);
  });
});

describe("unconfirmedWorks", () => {
  it("has each vendor that was chosen and has not signed, whoever else signed for the same work", () => {
    const chosen = asked("selected");
    const works = unconfirmedWorks([asked(), chosen, asked("contracted"), asked("delivering")]);
    expect(works).toEqual([{ option: chosen, isChosen: true }]);
  });

  it("has a work once while nobody is chosen for it, sent to the family or not", () => {
    const first = asked("option", { presentedAt: null });
    const other = asked("shortlisted", { function: SANGEET });
    expect(unconfirmedWorks([first, asked("shortlisted"), other])).toEqual([
      { option: first, isChosen: false },
      { option: other, isChosen: false },
    ]);
  });

  it("has nothing for a work that is signed for, finished, or that every vendor left", () => {
    const signed = [asked(), asked("contracted")];
    const finished = [asked("completed", { category: DECOR })];
    const left = [
      asked("cancelled", { function: SANGEET }),
      asked("declined", { function: SANGEET }),
    ];
    expect(unconfirmedWorks([...signed, ...finished, ...left])).toEqual([]);
  });
});
