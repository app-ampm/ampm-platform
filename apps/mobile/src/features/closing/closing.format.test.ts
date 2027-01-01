import { afterFacts, closedFacts, endedLine, leftToClose } from "./closing.format";

/* What the closing page says of where a wedding is on its way to being closed (AClosing, D-427). */

const PM = { canClose: true, canAnswer: false };
const list = (settled: number) => ({ settled, total: 8 });

describe("what is left before a wedding is closed", () => {
  it.each([
    [5, PM, 2, "Three things are open. Settle them, or ask a Super Admin if one can stay open."],
    [7, PM, 1, "One thing is open. Settle it, or ask a Super Admin if it can stay open."],
    [7, PM, 0, "One thing is open. The wedding can be closed after that."],
    [
      5,
      { canClose: true, canAnswer: true },
      1,
      "Three things are open. Settle them, or let one stay open.",
    ],
    [
      8,
      PM,
      0,
      "Everything is settled. The family is told, and can still read and download all of it.",
    ],
    [
      8,
      { canClose: false, canAnswer: false },
      0,
      "Everything is settled. Its Project Manager or a Super Admin closes it.",
    ],
  ])("says it with %i of 8 settled", (settled, may, askable, words) => {
    expect(leftToClose(list(settled), may, askable)).toBe(words);
  });

  it("says when the wedding ended once its days are over", () => {
    expect(endedLine({ dateTo: "2027-02-14" }, "2027-02-14")).toBeUndefined();
    expect(endedLine({ dateTo: "2027-02-14" }, "2027-02-15")).toBe("ended 14 February 2027");
  });
});

describe("what closing does", () => {
  const family = (facts: ReturnType<typeof afterFacts>) =>
    facts.find(({ key }) => key === "family");

  it("says how long the family reads it, and until when only while it can be closed", () => {
    const after = (isClosing: boolean) =>
      family(afterFacts({ readUntil: "2027-05-20" }, "2027-02-20", isClosing));
    expect(after(false)?.value).toBe("Reads and downloads it for 3 months, then no longer");
    expect(after(false)?.detail).toBeUndefined();
    expect(after(true)?.detail).toBe("Until 20 May 2027, if you close it today");
    // The end of a shorter month counts as a whole one.
    const short = afterFacts({ readUntil: "2027-02-28" }, "2027-01-31", false);
    expect(family(short)?.value).toMatch(/for 1 month, /);
  });

  it("says of a closed one since when, and whether they still read it", () => {
    const closed = { closedOn: "2027-02-19", readUntil: "2027-05-19" };
    const [first] = closedFacts(closed, "2027-03-01");
    expect(first).toMatchObject({ label: "Closed on", value: "19 February 2027" });
    expect(family(closedFacts(closed, "2027-05-19"))?.value).toMatch(/^Reads and downloads it/);
    expect(family(closedFacts(closed, "2027-05-20"))?.value).toBe("Read it until 19 May 2027");
  });
});
