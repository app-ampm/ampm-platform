import { scrollToShow } from "./use-rail-scroll";

const LIST = { offset: 0, viewport: 400, content: 1000 };

describe("scrollToShow", () => {
  it("leaves the list where it is when the row is in view, or nothing is laid out", () => {
    expect(scrollToShow({ y: 100, height: 44 }, LIST)).toBeNull();
    expect(scrollToShow({ y: 700, height: 44 }, { ...LIST, viewport: 0 })).toBeNull();
  });

  it("brings a row below the window to the middle", () => {
    expect(scrollToShow({ y: 700, height: 44 }, LIST)).toBe(522);
  });

  it("counts a row under an arrow as out of view", () => {
    expect(scrollToShow({ y: 340, height: 44 }, LIST)).toBe(162);
    expect(scrollToShow({ y: 210, height: 44 }, { ...LIST, offset: 200 })).toBe(32);
  });

  it("never scrolls above the top", () => {
    expect(scrollToShow({ y: 0, height: 44 }, { ...LIST, offset: 200 })).toBe(0);
  });
});
