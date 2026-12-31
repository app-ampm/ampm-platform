import { AGREED, WITH_FAMILY } from "../wedding-designs/wedding-designs.test-utils";
import { whatItIs } from "./design-look";

describe("a design", () => {
  it("says what it is and for what", () => {
    expect(whatItIs(WITH_FAMILY)).toBe("Décor drawing, for Sangeet");
    expect(whatItIs(AGREED)).toBe("Mood board, for the whole wedding");
  });
});
