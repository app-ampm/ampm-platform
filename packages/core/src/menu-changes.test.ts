import { describe, expect, it } from "vitest";

import { compareMenus } from "./menu-changes";
import type { MenuCourses, MenuDish } from "./schemas/menus";

const dish = (name: string, more: Partial<MenuDish> = {}): MenuDish => ({
  name,
  description: null,
  food: "veg",
  marks: [],
  isLiveCounter: false,
  ...more,
});
const course = (name: string, ...dishes: MenuDish[]) => ({ name, dishes });
const BEFORE: MenuCourses = [
  course("To start", dish("Paneer tikka"), dish("Corn seekh")),
  course("Dinner", dish("Punjabi kadhi"), dish("Naan")),
];

/** Each dish that is not as it was, and those that are gone. */
const said = (after: MenuCourses, before: MenuCourses = BEFORE) => {
  const { courses, gone, count } = compareMenus(before, after);
  const changed = courses.flatMap(({ dishes }) =>
    dishes.flatMap((each) => (each.change ? [`${each.dish.name}: ${each.change}`] : [])),
  );
  return { changed, gone: gone.map(({ name }) => name), count };
};

describe("compareMenus", () => {
  it("says nothing of a version that serves the same", () => {
    expect(said(BEFORE)).toEqual({ changed: [], gone: [], count: 0 });
  });

  it("tells the new, the changed and the gone apart, and counts those that are marked", () => {
    const after = [
      course("To start", dish("Paneer tikka"), dish("Laal maas tart", { food: "non_veg" })),
      course("Dinner", dish("Punjabi kadhi", { description: "No onion" }), dish("Naan")),
    ];
    expect(said(after)).toEqual({
      changed: ["Laal maas tart: new", "Punjabi kadhi: changed"],
      gone: ["Corn seekh"],
      count: 2,
    });
  });

  it.each([
    ["its food", { food: "non_veg" }],
    ["what a guest is told of it", { marks: ["jain"] }],
    ["where it is cooked", { isLiveCounter: true }],
  ] as const)("counts a change of %s", (_what, more) => {
    const { marks, ...rest } = { marks: [] as const, ...more };
    const after = [course("Dinner", dish("Naan", { ...rest, marks: [...marks] }))];
    expect(said(after, [course("Dinner", dish("Naan"))]).changed).toEqual(["Naan: changed"]);
  });

  it("does not mind the order of the dishes, of the marks, or how a name is written", () => {
    const before = [course("Sweet", dish("Phirni"), dish("Barfi", { marks: ["jain", "vegan"] }))];
    const after = [course("sweet", dish("Barfi", { marks: ["vegan", "jain"] }), dish("Phirni"))];
    expect(said(after, before).count).toBe(0);
  });

  it("follows a dish to another course, and finds it changed there", () => {
    const after = [
      course("To start", ...BEFORE[0]!.dishes, dish("Naan")),
      course("Dinner", dish("Punjabi kadhi")),
    ];
    expect(said(after)).toEqual({ changed: ["Naan: changed"], gone: [], count: 1 });
  });

  it("takes the same name in two courses for two dishes", () => {
    const before = [course("Lunch", dish("Naan")), course("Dinner", dish("Naan"))];
    expect(said([course("Dinner", dish("Naan"))], before)).toEqual({
      changed: [],
      gone: ["Naan"],
      count: 0,
    });
  });

  it("finds everything new in a menu that had nothing", () => {
    expect(said(BEFORE, []).count).toBe(4);
  });
});
