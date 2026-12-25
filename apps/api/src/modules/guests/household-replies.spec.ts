import { describe, expect, it } from "vitest";

import { answersToChange, peopleOf, withoutPlace, type AnswerPlace } from "./household-replies.js";

const place = (guestId: string, functionId: string, status: AnswerPlace["status"]) => ({
  id: `${guestId}-${functionId}`,
  guestId,
  functionId,
  status,
});
const PLACES = [
  place("asha", "haldi", "no_response"),
  place("asha", "sangeet", "attending"),
  place("bina", "haldi", "attending"),
];

describe("what a household's reply changes (D-359)", () => {
  it("changes only the answers that are new, and leaves out those nobody gave", () => {
    const changes = answersToChange(
      [
        { guestId: "asha", functionId: "haldi", status: "attending" },
        { guestId: "asha", functionId: "sangeet", status: "attending" },
      ],
      PLACES,
    );
    expect(changes).toEqual([place("asha", "haldi", "attending")]);
  });

  it("finds the answers of somebody who has no place there", () => {
    const answers = [
      { guestId: "asha", functionId: "haldi", status: "attending" as const },
      { guestId: "bina", functionId: "sangeet", status: "attending" as const },
      { guestId: "someone", functionId: "haldi", status: "attending" as const },
    ];
    expect(withoutPlace(answers, PLACES)).toEqual([1, 2]);
  });

  it("counts each person once, and a maybe never as coming", () => {
    expect(
      peopleOf([
        { guestId: "asha", functionId: "haldi", status: "attending" },
        { guestId: "asha", functionId: "sangeet", status: "attending" },
        { guestId: "bina", functionId: "haldi", status: "tentative" },
      ]),
    ).toEqual({ people: 2, coming: 1 });
  });
});
