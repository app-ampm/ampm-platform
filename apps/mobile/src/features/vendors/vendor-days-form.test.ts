import { checkDays, daysBody, draftFromDays } from "./vendor-days-form";

const draft = {
  ...draftFromDays("new"),
  dateFrom: "2027-02-12",
  status: "available",
} as const;

describe("the days a vendor told AMPM about", () => {
  it("is one day alone when no last day is given", () => {
    expect(daysBody(draft)).toMatchObject({ dateFrom: "2027-02-12", dateTo: "2027-02-12" });
  });

  it("asks for the first day before it finds fault with the last", () => {
    expect(checkDays({ ...draft, dateFrom: "", dateTo: "2027-02-12" })).toMatchObject({
      dateFrom: "Choose the first day",
      dateTo: undefined,
    });
  });

  it("refuses a last day before the first", () => {
    expect(checkDays({ ...draft, dateTo: "2027-02-11" }).dateTo).toBe(
      "The last day cannot come before the first",
    );
    expect(daysBody({ ...draft, dateTo: "2027-02-11" })).toBeNull();
  });
});
