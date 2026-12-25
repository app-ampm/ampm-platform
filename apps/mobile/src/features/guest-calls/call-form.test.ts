import type { AttendanceStatus, Household } from "@ampm/core";

import {
  HALDI_ID,
  householdFixture,
  MEERA_ID,
  ROHAN_ID,
  SANGEET_ID,
} from "../guests/guests.test-utils";
import { answerKey, answersOf } from "../guests/reply-form";
import {
  againFault,
  answeredCall,
  answersSaid,
  dayToOffer,
  emptyCall,
  laterCall,
  lostCall,
  stillOpen,
  type CallDraft,
} from "./call-form";

/* A call in the panel (D-375): Rohan is asked to the Haldi and the Sangeet, Meera to the Haldi, Ved to nothing. */

const HOME = householdFixture();
const said = (household: Household, draft: Partial<CallDraft>) =>
  answersSaid(household, answersOf(household), { ...emptyCall(household), ...draft });
const answer = (guestId: string, functionId: string, status: AttendanceStatus) => ({
  guestId,
  functionId,
  status,
});
/** The same home, where Rohan said he comes to the Haldi and may come to the Sangeet. */
const PARTLY: Household = {
  ...HOME,
  guests: HOME.guests.map((guest) =>
    guest.id === ROHAN_ID
      ? {
          ...guest,
          invitedTo: (guest.invitedTo ?? []).map((asked) => ({
            ...asked,
            status: asked.functionId === HALDI_ID ? ("attending" as const) : ("tentative" as const),
          })),
        }
      : guest,
  ),
};

describe("whether they come", () => {
  it("counts who has still to answer, and for what", () => {
    const open = stillOpen(HOME);
    expect([open.people, open.functions.map(({ name }) => name)]).toEqual([
      2,
      ["Haldi", "Sangeet"],
    ]);
    expect(stillOpen({ guests: [] })).toEqual({ people: 0, functions: [] });
  });

  it("has everybody come to all but the functions taken off", () => {
    expect(said(HOME, { coming: "yes", without: [SANGEET_ID] })).toEqual([
      answer(ROHAN_ID, HALDI_ID, "attending"),
      answer(ROHAN_ID, SANGEET_ID, "not_attending"),
      answer(MEERA_ID, HALDI_ID, "attending"),
    ]);
  });

  it("leaves what they answered before as it is", () => {
    expect(said(PARTLY, { coming: "no" })).toEqual([
      answer(ROHAN_ID, SANGEET_ID, "not_attending"),
      answer(MEERA_ID, HALDI_ID, "not_attending"),
    ]);
  });

  it("sends only what was changed when some of them come", () => {
    const answers = {
      ...answersOf(HOME),
      [answerKey({ guestId: MEERA_ID, functionId: HALDI_ID })]: "attending" as const,
    };
    expect(said(HOME, { coming: "some", answers })).toEqual([
      answer(MEERA_ID, HALDI_ID, "attending"),
    ]);
  });
});

describe("what is kept of a call", () => {
  const TODAY = "2026-11-07";
  const draft = emptyCall(HOME);
  const opened = answersOf(HOME);

  it("is nothing until they said something, a note being enough", () => {
    expect(answeredCall(HOME, opened, { ...draft, note: "  " })).toBeNull();
    expect(answeredCall(HOME, opened, { ...draft, note: " Lands on Friday " })).toEqual({
      outcome: "answered",
      answers: [],
      note: "Lands on Friday",
    });
  });

  it("is a day to call again that is still to come", () => {
    expect(dayToOffer(TODAY)).toBe("2026-11-08");
    expect(laterCall({ ...draft, again: "2026-11-08" }, TODAY)).toEqual({
      outcome: "call_back",
      callAgainOn: "2026-11-08",
      note: null,
    });
    expect(laterCall({ ...draft, again: "2026-11-06" }, TODAY)).toBeNull();
    expect(againFault({ again: "2026-11-06" }, TODAY)).toMatch(/still to come/);
    expect(againFault({ again: "soon" }, TODAY)).toMatch(/Write a day/);
    expect(againFault({ again: "" }, TODAY)).toBeUndefined();
  });

  it("keeps the note with a call nobody took, and no answer", () => {
    expect(lostCall("no_answer", { ...draft, coming: "yes", note: "Rang twice" })).toEqual({
      outcome: "no_answer",
      note: "Rang twice",
    });
  });
});
