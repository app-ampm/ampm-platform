import type { ClientRequestMove } from "@ampm/core";

import { answerActions, sendLabel, whoDecides, wordsMissing } from "./answer-actions";
import { ANSWERED, COST, PARKING_TAKEN, readOnly, SONGS } from "./wedding-requests.test-utils";

type Standing = Parameters<typeof answerActions>[0]["status"];

const labels = (status: Standing, moves: readonly ClientRequestMove[]) =>
  answerActions({ status, can: { ...PARKING_TAKEN.can, moves: [...moves] } }).map(
    ({ label }) => label,
  );

describe("what is next once the words are sent (§7, D-321)", () => {
  it("answers a question first, and says a change is done", () => {
    expect(labels("under_review", PARKING_TAKEN.can.moves)).toEqual([
      "Answer it",
      "Ask them something",
      "We’re checking",
    ]);
    expect(labels("accepted", ["implemented"])).toEqual(["Mark it done", "Just write to them"]);
  });

  it("never says yes or no to a change unless it is chosen", () => {
    expect(labels("under_review", SONGS.can.moves)).toEqual([
      "We’re checking",
      "Say yes",
      "Ask them something",
      "Say no",
    ]);
  });

  it("just writes to them where nothing settles it", () => {
    expect(labels("clarification_requested", ["under_review"])).toEqual([
      "Just write to them",
      "Look at it again",
    ]);
    expect(labels("answered", ANSWERED.can.moves)).toEqual(["Just write to them", "Close it"]);
  });

  it("offers a reader nothing", () => {
    expect(answerActions(readOnly(SONGS))).toEqual([]);
  });

  it("asks for words only where the family has to read some", () => {
    expect(wordsMissing("rejected")).toBe("Say why it can’t be done");
    expect(wordsMissing("answered")).toBe("Write the answer");
    expect(wordsMissing("write")).toBe("Write what to tell them");
    expect(wordsMissing("implemented")).toBeNull();
    expect(wordsMissing("closed")).toBeNull();
  });

  it("says on the button who reads the words, or what it does without any", () => {
    const named = answerActions({ status: "answered", can: { ...SONGS.can, moves: ["closed"] } });
    expect(named.map((action) => sendLabel(action, "Rhea"))).toEqual(["Send to Rhea", "Close it"]);
  });

  it("says who decides a change to someone who has it and may not", () => {
    const notTheirs = {
      ...SONGS,
      can: { ...SONGS.can, moves: ["clarification_requested" as const] },
    };
    expect(whoDecides(notTheirs)).toContain("The Project Manager says yes or no");
    const veryLarge = { ...notTheirs, cost: { ...COST, ofTotal: 18, needsSuperAdmin: true } };
    expect(whoDecides(veryLarge)).toBe(
      "It moves the whole budget by 18%, so only a Super Admin says yes to it.",
    );
    expect(whoDecides(SONGS)).toBeUndefined();
    expect(whoDecides(PARKING_TAKEN)).toBeUndefined();
  });
});
