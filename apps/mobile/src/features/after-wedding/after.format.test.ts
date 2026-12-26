import { afterThatDay, howLongItStays, whatItWas } from "./after.format";

describe("the words of a wedding that is over (D-428)", () => {
  it("says how many days it was, and its functions once they are known", () => {
    const dates = { dateFrom: "2027-02-12", dateTo: "2027-02-14" };
    expect(whatItWas(dates, 4)).toBe("Three days and four functions.");
    expect(whatItWas(dates, undefined)).toBe("Three days.");
    expect(whatItWas({ ...dates, dateTo: "2027-02-12" }, 1)).toBe("One day and one function.");
  });

  it("says until when it is read only once AMPM has closed it", () => {
    expect(howLongItStays(null)).toBe("Everything from it stays here.");
    expect(howLongItStays("2027-05-14")).toBe("Everything from it stays here until 14 May 2027.");
    expect(afterThatDay("2027-05-14")).toMatch(/^After 14 May 2027 .* before then\.$/);
  });
});
