import type { ClientRequestMove } from "@ampm/core";

import { answerActions, answerLabel, whoDecides, wordsMissing } from "./answer-actions";
import { ANSWERED, COST, PARKING_TAKEN, readOnly, SONGS } from "./wedding-requests.test-utils";

const labels = (moves: readonly ClientRequestMove[], canWrite = true) => {
  const { main, others } = answerActions({
    can: { ...PARKING_TAKEN.can, canWrite, moves: [...moves] },
  });
  return [main?.label ?? null, others.map(({ label }) => label)];
};

describe("the buttons under an answer (§7, D-321)", () => {
  it("puts what settles it first, then the rest in one order", () => {
    expect(labels(PARKING_TAKEN.can.moves)).toEqual([
      "Send this answer",
      ["Ask them something", "Just write to them"],
    ]);
    expect(labels(SONGS.can.moves)).toEqual([
      "Say yes",
      ["Ask them something", "Just write to them", "Say no"],
    ]);
    expect(labels(["implemented"])).toEqual(["Mark it done", ["Just write to them"]]);
  });

  it("lets writing to them stand out where nothing settles it yet", () => {
    expect(labels(["under_review"])).toEqual(["Send it to them", ["Look at it again"]]);
    expect(labels(ANSWERED.can.moves)).toEqual(["Send it to them", ["Close it"]]);
  });

  it("offers a reader nothing", () => {
    expect(answerActions(readOnly(SONGS))).toEqual({ main: null, others: [] });
  });

  it("asks for words only where the family has to read some", () => {
    expect(wordsMissing("rejected")).toBe("Say why it can’t be done");
    expect(wordsMissing("answered")).toBe("Write the answer");
    expect(wordsMissing("write")).toBe("Write what to tell them");
    expect(wordsMissing("implemented")).toBeNull();
    expect(wordsMissing("closed")).toBeNull();
  });

  it("calls the box an answer only where one can be given", () => {
    expect(answerLabel(answerActions(PARKING_TAKEN).main)).toBe("Your answer");
    expect(answerLabel(answerActions(ANSWERED).main)).toBe("Write to them");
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
