import { firstFault, placeRefusals, withoutEdited } from "./wedding-form.errors";

describe("where the wedding form's errors sit", () => {
  it("puts each refusal under its field, the first one kept, and leaves out one with no field", () => {
    expect(
      placeRefusals([
        { path: "dateTo", message: "This day has passed." },
        { path: "dateTo", message: "Another word on it." },
        { path: "link.enquiryIds", message: "One of these is on another wedding." },
        { path: "somethingElse", message: "No field for this." },
      ]),
    ).toEqual({
      dateTo: "This day has passed.",
      link: "One of these is on another wedding.",
    });
  });

  it("finds the first fault in the page's order, not in the order they came", () => {
    expect(firstFault({ projectLeadUserId: "Choose", name: "Name it" })).toBe("name");
    expect(firstFault({})).toBeUndefined();
  });

  it("clears an error once its field is edited, and leaves the rest", () => {
    const errors = { name: "Name it", dateTo: "Enter the last day" };
    expect(withoutEdited(errors, { name: "A" })).toEqual({ dateTo: "Enter the last day" });
    expect(withoutEdited(errors, { guestsConfirmed: true })).toEqual(errors);
  });
});
