import { describe, expect, it } from "vitest";

import {
  MAX_MENU_COURSES,
  MAX_MENU_DISHES,
  menuCreateRequest,
  menuUpdateRequest,
  menuVersionCreateRequest,
  menuVersionUpdateRequest,
} from "./menus";

const FUNCTION = "0192f3a0-7d3e-7b1a-9c2f-000000000001";
const DINNER = { title: "Gala dinner", functionId: FUNCTION, serviceStyle: "buffet" };
const PANEER = { name: "Paneer tikka", food: "veg" };

const courses = (...sent: object[]) => menuVersionCreateRequest.safeParse({ courses: sent });
const dish = (extra: object) => courses({ name: "To start", dishes: [{ ...PANEER, ...extra }] });

describe("beginning and changing a menu", () => {
  it("is the hotel’s, with no price, until it is given one", () => {
    const nothing = { catererId: null, platePrice: null, budgetLineId: null };
    expect(menuCreateRequest.parse(DINNER)).toEqual({ ...DINNER, ...nothing });
  });

  it("needs a name, a function and a way it is served", () => {
    const refused = [
      { ...DINNER, title: " " },
      { ...DINNER, functionId: null },
      { ...DINNER, serviceStyle: "picnic" },
      { ...DINNER, platePrice: { minor: -1, currency: "INR" } },
    ];
    for (const request of refused) {
      expect(menuCreateRequest.safeParse(request).success).toBe(false);
    }
  });

  it("takes neither where it stands nor how many come from a request", () => {
    for (const field of ["status", "numbers", "headcount", "isShownToFamily"]) {
      expect(menuCreateRequest.safeParse({ ...DINNER, [field]: "approved" }).success).toBe(false);
    }
    expect(menuUpdateRequest.safeParse({}).success).toBe(false);
    expect(menuUpdateRequest.parse({ catererId: null })).toEqual({ catererId: null });
  });
});

describe("the dishes of a version", () => {
  it("begins with none, and says only what was said of each", () => {
    expect(menuVersionCreateRequest.parse({})).toEqual({ summary: null, courses: [] });
    expect(dish({}).data?.courses[0]?.dishes).toEqual([
      { ...PANEER, description: null, marks: [], isLiveCounter: false },
    ]);
  });

  it("calls nothing Jain or vegan that is not vegetarian", () => {
    for (const mark of ["jain", "vegan"]) {
      expect(dish({ marks: [mark] }).success, mark).toBe(true);
      const { error } = dish({ food: "non_veg", marks: [mark] });
      expect(error?.issues[0]?.path, mark).toEqual(["courses", 0, "dishes", 0, "marks"]);
    }
    expect(dish({ food: "non_veg", marks: ["gluten_free", "contains_nuts"] }).success).toBe(true);
    expect(dish({ marks: ["jain", "jain"] }).success).toBe(false);
  });

  it("has a dish in each course, and each course once", () => {
    const sweet = { name: "Sweet", dishes: [PANEER] };
    expect(courses(sweet, { ...sweet, name: "To start" }).success).toBe(true);
    expect(courses({ name: "Sweet", dishes: [] }).success).toBe(false);
    expect(courses(sweet, { ...sweet, name: "sweet" }).success).toBe(false);
    expect(courses({ ...sweet, name: "" }).success).toBe(false);
  });

  it("is no longer than anybody could read", () => {
    const many = (count: number) => Array.from({ length: count }, (_, at) => at);
    const each = (count: number, dishes: number) =>
      many(count).map((at) => ({ name: `Course ${at}`, dishes: many(dishes).map(() => PANEER) }));
    expect(courses(...each(MAX_MENU_COURSES, 1)).success).toBe(true);
    expect(courses(...each(MAX_MENU_COURSES + 1, 1)).success).toBe(false);
    expect(courses(...each(2, MAX_MENU_DISHES / 2)).success).toBe(true);
    expect(courses(...each(2, MAX_MENU_DISHES / 2 + 1)).success).toBe(false);
  });

  it("changes only what is sent", () => {
    expect(menuVersionUpdateRequest.parse({ summary: "Lighter" })).toEqual({ summary: "Lighter" });
    expect(menuVersionUpdateRequest.safeParse({}).success).toBe(false);
  });
});
