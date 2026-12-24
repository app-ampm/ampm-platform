import {
  answerBody,
  answeredFor,
  checkAnswer,
  EMPTY_ANSWER,
  leftToAnswer,
  recordedWords,
  recordLabel,
} from "./record-answer.form";
import { ANANYA, KABIR, PALACE, RETREAT } from "./wedding-approvals.test-utils";

const LETTER = {
  file: new Blob(["%PDF-1.4"]),
  mimeType: "application/pdf",
  sizeBytes: 2_400_000,
  name: "letter.pdf",
};
const NO_FAULTS = { approval: undefined, who: undefined, note: undefined, file: undefined };

describe("whose answer it is", () => {
  it("is the one chosen, or the only one left", () => {
    expect(answeredFor(EMPTY_ANSWER, leftToAnswer(PALACE))).toBeNull();
    const chosen = { ...EMPTY_ANSWER, approverUserId: ANANYA.id };
    expect(answeredFor(chosen, leftToAnswer(PALACE))?.name).toBe("Ananya Sharma");
    expect(answeredFor(EMPTY_ANSWER, leftToAnswer(RETREAT))?.name).toBe("Kabir Malhotra");
    // Ananya has answered this one already.
    expect(answeredFor(chosen, leftToAnswer(RETREAT))?.name).toBe("Kabir Malhotra");
    expect(leftToAnswer(null)).toEqual([]);
  });
});

describe("checkAnswer", () => {
  it("wants to know what, who and how", () => {
    expect(checkAnswer(EMPTY_ANSWER, null).approval).toBe("Choose what they answered");
    expect(checkAnswer(EMPTY_ANSWER, PALACE)).toMatchObject({
      who: "Choose who told you",
      note: "Write how they told you, or attach their message",
    });
  });

  it("takes a note or their message for a yes, and words for anything else", () => {
    const kabirs = { ...EMPTY_ANSWER, approverUserId: KABIR.id };
    expect(checkAnswer({ ...kabirs, note: "On a call" }, PALACE)).toEqual(NO_FAULTS);
    expect(checkAnswer({ ...kabirs, file: LETTER }, PALACE)).toEqual(NO_FAULTS);
    const no = { ...kabirs, file: LETTER, decision: "rejected" } as const;
    expect(checkAnswer(no, PALACE).note).toBe("Say why, in a few words");
    const changes = { ...kabirs, note: "  ", decision: "revision_requested" } as const;
    expect(checkAnswer(changes, PALACE).note).toBe("Say what should change");
  });

  it("refuses a file over the limit before it is sent", () => {
    const big = { ...EMPTY_ANSWER, file: { ...LETTER, sizeBytes: 21 * 1024 * 1024 } };
    expect(checkAnswer(big, RETREAT).file).toBe("Choose a file under 20 MB");
  });
});

describe("what is sent and said", () => {
  it("sends the note without its blanks, and the kept message by its id", () => {
    const draft = { ...EMPTY_ANSWER, note: " On a call " };
    expect(answerBody(draft, KABIR.id, null)).toEqual({
      approverUserId: KABIR.id,
      decision: "approved",
      comment: "On a call",
    });
    expect(answerBody(EMPTY_ANSWER, KABIR.id, PALACE.id)).toEqual({
      approverUserId: KABIR.id,
      decision: "approved",
      comment: null,
      evidenceDocumentId: PALACE.id,
    });
  });

  it("names whose answer the button records", () => {
    const [ananya] = leftToAnswer(PALACE);
    expect(recordLabel("approved", ananya ?? null)).toBe("Record Ananya’s yes");
    expect(recordLabel("rejected", ananya ?? null)).toBe("Record Ananya’s no");
    expect(recordLabel("revision_requested", null)).toBe("Record their changes");
    expect(ananya && recordedWords("approved", ananya)).toBe("Ananya’s yes is written down");
  });
});
