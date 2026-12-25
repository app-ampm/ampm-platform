import type { MenuCourses } from "@ampm/core";

import {
  courseNamed,
  withCourseAt,
  withDish,
  withDishes,
  withoutCourse,
  withoutDish,
} from "./courses";
import {
  checkCourse,
  checkDish,
  checkDishes,
  coursesWith,
  dishesAround,
  dishesFrom,
  draftForDishes,
  draftFromDish,
  marksFor,
  placesAmong,
  withMark,
} from "./dishes-form";
import { dish, FIRST } from "./wedding-menus.test-utils";

/* What a draft's courses become with one thing changed, and what the forms for that send (TW-35, D-379). */

/** The courses in a line each: "Dinner: Laal maas, Naan". */
const said = (courses: MenuCourses) =>
  courses.map(({ name, dishes }) => `${name}: ${dishes.map((each) => each.name).join(", ")}`);
const START = "To start: Paneer tikka";
const DINNER = "Dinner: Laal maas, Kadhi pakora, Naan";
const SWEET = "Sweet: Jalebi, Kulfi";
const NAAN = FIRST[1]!.dishes[2]!;

describe("a draft's courses", () => {
  it("take dishes at the end of a course, whichever way its name is written", () => {
    expect(said(withDishes(FIRST, " sweet ", [dish("Phirni")]))).toEqual([
      START,
      DINNER,
      `${SWEET}, Phirni`,
    ]);
    expect(said(withDishes(FIRST, " Late night ", [dish("Maggi")]))).toEqual([
      START,
      DINNER,
      SWEET,
      "Late night: Maggi",
    ]);
  });

  it("move a dish within its course and to another", () => {
    const from = { course: 1, dish: 2 };
    expect(said(withDish(FIRST, from, NAAN, { course: 1, dish: 0 }))[1]).toBe(
      "Dinner: Naan, Laal maas, Kadhi pakora",
    );
    expect(said(withDish(FIRST, from, NAAN, { course: 2, dish: 1 }))).toEqual([
      START,
      "Dinner: Laal maas, Kadhi pakora",
      "Sweet: Jalebi, Naan, Kulfi",
    ]);
  });

  it("lose a course with its last dish, taken off or moved away", () => {
    expect(said(withoutDish(FIRST, { course: 0, dish: 0 }))).toEqual([DINNER, SWEET]);
    const tikka = FIRST[0]!.dishes[0]!;
    expect(said(withDish(FIRST, { course: 0, dish: 0 }, tikka, { course: 1, dish: 3 }))).toEqual([
      "Dinner: Laal maas, Kadhi pakora, Naan, Paneer tikka",
      SWEET,
    ]);
  });

  it("take another name and another place for a course, or none", () => {
    expect(said(withCourseAt(FIRST, 2, "Mithai", 0))).toEqual([
      "Mithai: Jalebi, Kulfi",
      START,
      DINNER,
    ]);
    expect(said(withoutCourse(FIRST, 1))).toEqual([START, SWEET]);
    expect(courseNamed(FIRST, "dinner")).toBe(1);
    expect(courseNamed(FIRST, "Lunch")).toBe(-1);
  });
});

describe("dishes written a line each", () => {
  it("are read as a hotel sends them, with what is in them after a dash", () => {
    expect(
      dishesFrom("1. Paneer tikka - Mint chutney\n• Corn seekh\n\n - Fish amritsari: carom", "veg"),
    ).toEqual([
      dish("Paneer tikka", { description: "Mint chutney" }),
      dish("Corn seekh"),
      dish("Fish amritsari", { description: "carom" }),
    ]);
  });

  it("keep a dash inside a name, and take the food they all are", () => {
    expect(dishesFrom("Stir-fried greens\r\nTawa fish", "non_veg")).toEqual([
      dish("Stir-fried greens", { food: "non_veg" }),
      dish("Tawa fish", { food: "non_veg" }),
    ]);
  });

  it("are checked before they are sent", () => {
    const draft = draftForDishes(null);
    expect(checkDishes(FIRST, draft, true)).toEqual({
      course: "Name the course",
      text: "Write one dish at least",
    });
    expect(checkDishes(FIRST, { ...draft, course: "dinner", text: "Raita" }, true).course).toBe(
      "The menu has this course. Add them there",
    );
    const long = { ...draftForDishes("Dinner"), text: "x".repeat(121) };
    expect(checkDishes(FIRST, long, false).text).toMatch(/is too long for a dish’s name$/);
    const wordy = { ...long, text: `Raita - ${"x".repeat(201)}` };
    expect(checkDishes(FIRST, wordy, false).text).toBe("Say less about Raita: 200 letters at most");
    const many = { ...long, text: "Raita\n".repeat(145) };
    expect(checkDishes(FIRST, many, false).text).toBe("A menu has 150 dishes at most");
    const course = [{ name: "One", dishes: [dish("Naan")] }];
    const full = Array.from({ length: 20 }, (_each, index) => ({
      ...course[0]!,
      name: `${index}`,
    }));
    expect(checkDishes(full, { ...draft, course: "One more", text: "Raita" }, true).course).toBe(
      "A menu has 20 courses at most",
    );
  });
});

describe("one dish's form", () => {
  const opened = { courses: FIRST, at: { course: 1, dish: 1 } };

  it("saves it where it stands, and drops what a dish with meat cannot be", () => {
    const draft = {
      ...draftFromDish(opened),
      name: " Kadhi ",
      description: " No onion ",
      marks: ["jain", "gluten_free"] as const,
    };
    expect(coursesWith(opened, draft)[1]!.dishes[1]).toEqual(
      dish("Kadhi", { description: "No onion", marks: ["jain", "gluten_free"] }),
    );
    expect(coursesWith(opened, { ...draft, food: "non_veg" })[1]!.dishes[1]!.marks).toEqual([
      "gluten_free",
    ]);
    expect(marksFor("non_veg")).toEqual(["gluten_free", "contains_nuts"]);
    expect(withMark(["contains_nuts"], "jain", true)).toEqual(["jain", "contains_nuts"]);
    expect(withMark(["jain", "contains_nuts"], "jain", false)).toEqual(["contains_nuts"]);
  });

  it("offers the places among the other dishes", () => {
    expect(placesAmong(dishesAround(opened, "1")).map(({ label }) => label)).toEqual([
      "First",
      "After Laal maas",
      "After Naan",
    ]);
    expect(dishesAround(opened, "2")).toEqual(["Jalebi", "Kulfi"]);
  });

  it("needs a name", () => {
    expect(checkDish({ ...draftFromDish(opened), name: "  " }).name).toBe("Name the dish");
    expect(checkDish(draftFromDish(opened)).name).toBeUndefined();
  });
});

it("a course needs a name no other has", () => {
  const opened = { courses: FIRST, at: 1 };
  expect(checkCourse(opened, { name: " ", place: "1" }).name).toBe("Name the course");
  expect(checkCourse(opened, { name: "SWEET", place: "1" }).name).toBe(
    "The menu has another course of this name",
  );
  expect(checkCourse(opened, { name: "dinner", place: "1" }).name).toBeUndefined();
});
