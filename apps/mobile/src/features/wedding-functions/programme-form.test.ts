import { checkLine, draftFromLine, lineBody, lineChanges } from "./programme-form";
import { ARRIVE, DANCE } from "./wedding-functions.test-utils";

describe("a line of a programme", () => {
  it("needs a start and what happens", () => {
    expect(checkLine(draftFromLine(null))).toEqual({
      startTime: "Enter when it starts",
      endTime: undefined,
      title: "Say what happens",
    });
    expect(checkLine({ ...draftFromLine(ARRIVE), endTime: "19:00" }).endTime).toBe(
      "The end must come after the start",
    );
  });

  it("is for the family unless its writer says otherwise, or may not share it", () => {
    const draft = { ...draftFromLine(null), startTime: "20:00", title: " Dinner " };
    expect(lineBody(draft, true)).toEqual({
      startTime: "20:00",
      endTime: null,
      title: "Dinner",
      description: null,
      clientVisible: true,
    });
    expect(lineBody(draft, false)).not.toHaveProperty("clientVisible");
  });

  it("sends only what an edit changed", () => {
    expect(lineChanges(draftFromLine(DANCE), DANCE, true)).toEqual({});
    const shared = { ...draftFromLine(DANCE), isShared: true, title: "First dance" };
    expect(lineChanges(shared, DANCE, true)).toEqual({ title: "First dance", clientVisible: true });
    expect(lineChanges(shared, DANCE, false)).toEqual({ title: "First dance" });
  });
});
