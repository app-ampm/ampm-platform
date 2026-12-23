import {
  answerChoices,
  answeredBy,
  checkVendorAnswer,
  emptyVendorAnswer,
  vendorAnswerBody,
  vendorAnswerLabel,
  vendorAnswerSaid,
} from "./vendor-answer.form";
import { KABIR, MESSAGE_ID, RHEA } from "./wedding-vendors.test-utils";

const BOTH = [RHEA, KABIR];
const EMPTY = emptyVendorAnswer();
const LETTER = {
  file: new Blob(["%PDF-1.4"]),
  mimeType: "application/pdf",
  sizeBytes: 2_400_000,
  name: "letter.pdf",
};

it("is the answer of the one chosen, or of the only one who approves", () => {
  expect(answeredBy(EMPTY, BOTH)).toBeNull();
  expect(answeredBy({ decidedBy: KABIR.id }, BOTH)).toBe(KABIR);
  expect(answeredBy(EMPTY, [RHEA])).toBe(RHEA);
  expect(answeredBy({ decidedBy: KABIR.id }, [])).toBeNull();
});

describe("checkVendorAnswer", () => {
  it("wants to know what, who and how", () => {
    expect(checkVendorAnswer(EMPTY, BOTH)).toEqual({
      decision: "Choose what they said",
      who: "Choose who told you",
      note: "Write how they told you, or attach their message",
      file: undefined,
    });
  });

  it("takes a note or their message, and no file the server would refuse", () => {
    const said = { ...EMPTY, decision: "selected", decidedBy: RHEA.id } as const;
    const none = { decision: undefined, who: undefined, note: undefined, file: undefined };
    expect(checkVendorAnswer({ ...said, note: "On a call" }, BOTH)).toEqual(none);
    expect(checkVendorAnswer({ ...said, file: LETTER }, BOTH)).toEqual(none);
    const heavy = { ...LETTER, sizeBytes: 500_000_000 };
    expect(checkVendorAnswer({ ...said, file: heavy }, BOTH).file).toMatch(/^Choose a file under/);
  });
});

it("sends whose answer it is, the note, and the message only when there is one", () => {
  expect(vendorAnswerBody({ note: " On a call " }, "declined", RHEA.id, null)).toEqual({
    decision: "declined",
    decidedBy: RHEA.id,
    comment: "On a call",
  });
  expect(vendorAnswerBody({ note: "" }, "selected", RHEA.id, MESSAGE_ID)).toEqual({
    decision: "selected",
    decidedBy: RHEA.id,
    comment: null,
    evidenceDocumentId: MESSAGE_ID,
  });
});

it("says on the button what it records, and whose", () => {
  expect(vendorAnswerLabel(null, null)).toBe("Record their answer");
  expect(vendorAnswerLabel("selected", RHEA)).toBe("Record Rhea’s yes");
  expect(vendorAnswerSaid("declined", KABIR)).toBe("Kabir’s no is written down");
  expect(answerChoices(["selected", "declined"]).map(({ label }) => label)).toEqual([
    "They choose it",
    "Not this one",
  ]);
});
