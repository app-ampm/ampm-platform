import { holderOptions, SOMEBODY_ELSE } from "@/features/wedding-day/holder-draft";

import { checkBody, checkChanges, checkErrors, draftFromCheck } from "./check-form";
import { answerBody, answerDraft, answerErrors, askDraft, askErrors } from "./exception-form";
import {
  exceptionFixture,
  FLOWERS,
  KABIR_ID,
  PERMIT,
  readinessFixture,
  sangeet,
  SOUND,
  THE_WEEK_BEFORE,
} from "./readiness.test-utils";

const NOW = new Date(THE_WEEK_BEFORE);
const { people } = readinessFixture();

describe("a check's form (D-401)", () => {
  it("opens on India's clock, and sends only what was changed", () => {
    const opened = draftFromCheck(SOUND);
    expect(opened).toMatchObject({ day: "2027-02-13", time: "17:30" });
    expect(checkChanges(opened, opened)).toEqual({});
    expect(checkChanges({ ...opened, time: "18:00" }, opened)).toEqual({
      dueAt: "2027-02-13T12:30:00.000Z",
    });
    expect(checkChanges({ ...opened, owner: KABIR_ID }, opened)).toEqual({
      owner: { userId: KABIR_ID },
    });
  });

  it("takes a name typed in for somebody who is not of AMPM, and nobody at all", () => {
    const opened = draftFromCheck(PERMIT);
    expect(opened).toMatchObject({ owner: SOMEBODY_ELSE, ownerName: "Hotel" });
    expect(checkBody(opened).owner).toEqual({ name: "Hotel" });
    expect(checkBody(draftFromCheck(FLOWERS))).toEqual({
      title: "Flowers at the gate",
      isRequired: false,
      owner: null,
      dueAt: null,
    });
  });

  it("means the end of the working day by a day with no time", () => {
    const draft = { ...draftFromCheck(null), title: "Generator here", day: "2027-02-12" };
    expect(checkErrors(draft)).toEqual({});
    expect(checkBody(draft).dueAt).toBe("2027-02-12T12:30:00.000Z");
  });

  it("asks for what is missing", () => {
    const draft = { ...draftFromCheck(null), owner: SOMEBODY_ELSE, time: "25:00" };
    expect(checkErrors(draft)).toEqual({
      title: "Say what is checked",
      ownerName: "Say who it is",
      day: "Choose the day",
      time: "Enter a time, such as 18:30",
    });
  });

  it("offers whoever has it now, though they left the wedding", () => {
    const gone = { ...SOUND, owner: { userId: "gone", name: "Zoya Former" } };
    const labels = holderOptions(people, gone.owner).map(({ label }) => label);
    expect(labels).toEqual([
      "Nobody yet",
      "Priya Manager",
      "Kabir Hospitality",
      "Zoya Former",
      "Somebody else",
    ]);
    expect(holderOptions(people, SOUND.owner)).toHaveLength(4);
  });
});

describe("an exception's forms (D-402)", () => {
  const of = (exception = SOUND.exception) => ({
    function: sangeet(null).function,
    check: { ...PERMIT, exception },
  });

  it("asks until two hours after the function starts, unless told otherwise", () => {
    expect(askDraft(of())).toEqual({ reason: "", cover: "", day: "2027-02-13", time: "21:30" });
    expect(askErrors(askDraft(of()), NOW)).toEqual({
      reason: "Say why it can’t be done in time",
      cover: "Say what covers for it meanwhile",
      day: undefined,
      time: undefined,
    });
    const past = { reason: "a", cover: "b", day: "2027-02-06", time: "11:00" };
    expect(askErrors(past, NOW).time).toBe("That time has passed");
  });

  it("lets a no go without a time, never without a reason", () => {
    const draft = { ...answerDraft(of(exceptionFixture())), day: "", time: "" };
    expect(answerErrors(draft, false, NOW)).toEqual({
      answer: "Say why",
      day: undefined,
      time: undefined,
    });
    expect(answerErrors(draft, true, NOW).day).toBe("Choose the day");
    expect(answerBody({ ...draft, answer: " No " }, false, PERMIT)).toEqual({
      isAllowed: false,
      answer: "No",
      version: 3,
    });
  });
});
