import { archPath, garland } from "./shapes";

describe("archPath", () => {
  it("starts and ends on the floor, with the point at the top centre", () => {
    const path = archPath(170, 184);
    expect(path.startsWith("M0 184L0 110.4")).toBe(true);
    expect(path).toContain(" 85 0A");
    expect(path.endsWith("L170 184Z")).toBe(true);
  });

  it("draws two arcs for every cusp: four for a picture, three for a mark", () => {
    expect(archPath(170, 184).match(/A/g)).toHaveLength(8);
    expect(archPath(34, 42, { cusps: 3 }).match(/A/g)).toHaveLength(6);
  });

  it("is the outline the boards draw", () => {
    // Admin-Home's 34 by 42 function mark.
    expect(archPath(34, 42, { cusps: 3 })).toContain("L0 22.44");
  });
});

describe("garland", () => {
  it("hangs one flower for each step, the done ones first", () => {
    const { flowers } = garland(7, 3, 354);
    expect(flowers).toHaveLength(7);
    expect(flowers.filter((flower) => flower.done)).toHaveLength(3);
    expect(flowers.slice(0, 3).every((flower) => flower.done)).toBe(true);
  });

  it("keeps the ends level and lets the middle hang lowest, inside the width", () => {
    const { flowers, height } = garland(5, 0, 300, { sag: 16, size: 34 });
    expect(flowers[0]).toMatchObject({ x: 0, y: 0 });
    expect(flowers[4]).toMatchObject({ x: 266, y: 0 });
    expect(flowers[2]?.y).toBe(16);
    expect(height).toBe(52);
  });

  it("puts a single step at the start", () => {
    expect(garland(1, 1, 300).flowers).toEqual([{ x: 0, y: 0, done: true }]);
  });
});
