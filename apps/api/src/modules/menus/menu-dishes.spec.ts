import type { MenuCourses } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { toCourses, toDishRows } from "./menu-dishes.js";

const dish = (name: string) => ({
  name,
  description: null,
  food: "veg" as const,
  marks: [],
  isLiveCounter: false,
});
const COURSES: MenuCourses = [
  { name: "To start", dishes: [dish("Paneer tikka"), dish("Dahi ke kebab")] },
  { name: "Sweet", dishes: [dish("Kesar phirni")] },
];

describe("a menu's dishes as rows", () => {
  it("numbers them through the courses, in the order they are served", () => {
    expect(
      toDishRows(COURSES).map(({ sortOrder, course, name }) => [sortOrder, course, name]),
    ).toEqual([
      [0, "To start", "Paneer tikka"],
      [1, "To start", "Dahi ke kebab"],
      [2, "Sweet", "Kesar phirni"],
    ]);
  });

  it("reads them back as they were written", () => {
    const dishes = toDishRows(COURSES).map(({ sortOrder: _, ...row }) => row);
    expect(toCourses({ dishes })).toEqual(COURSES);
    expect(toCourses({ dishes: [] })).toEqual([]);
  });
});
