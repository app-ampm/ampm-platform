import { changesText } from "./ask-for-changes";

describe("what AMPM reads when the family asks for changes", () => {
  it("is what they ticked in one line, then their own words", () => {
    expect(changesText(["Fewer rooms", "A lower price"], " About ₹3,000 a plate? ")).toBe(
      "Fewer rooms, A lower price.\nAbout ₹3,000 a plate?",
    );
  });

  it("is either alone, and nothing for neither", () => {
    expect(changesText(["A lower price"], "")).toBe("A lower price.");
    expect(changesText([], "Ten rooms fewer")).toBe("Ten rooms fewer");
    expect(changesText([], "  ")).toBe("");
  });
});
