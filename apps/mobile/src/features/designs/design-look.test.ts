import { AGREED, WITH_FAMILY } from "../wedding-designs/wedding-designs.test-utils";
import { designScene, whatItIs } from "./design-look";

describe("a design", () => {
  it("is drawn as what it is for until it has a picture, and as paper when it is printed", () => {
    expect(designScene(WITH_FAMILY)).toBe("sangeet");
    expect(designScene({ category: "invitation", function: WITH_FAMILY.function })).toBe("invite");
    expect(designScene({ category: "render", function: null })).toBe("wedding");
  });

  it("says what it is and for what", () => {
    expect(whatItIs(WITH_FAMILY)).toBe("Décor drawing, for Sangeet");
    expect(whatItIs(AGREED)).toBe("Mood board, for the whole wedding");
  });
});
