import type { DishMark } from "@ampm/core";

import { comparedVersion } from "../menus/compared-version";
import { CALLED_OFF, DINNER } from "./family-menus.fixtures";
import { menuChanges, menuLine, nutsLine } from "./family-menus.format";

/* What a family reads about a menu beside its dishes (CP-34, AMenu). */

const NUTS: DishMark[] = ["contains_nuts"];
const [NEWEST, BEFORE] = DINNER.versions;
if (!NEWEST || !BEFORE) throw new Error("The dinner has two versions");
const NOW = comparedVersion(DINNER.versions, NEWEST);

describe("under a menu's name", () => {
  it("is its day, and its function where the name doesn't say so", () => {
    expect(menuLine(DINNER)).toBe("Saturday 13 February");
    expect(menuLine({ ...DINNER, title: "Dinner" })).toBe("Saturday 13 February, for Sangeet");
    expect(menuLine(CALLED_OFF)).toBe("Called off");
  });
});

describe("what a version changed", () => {
  it("is named dish by dish, and nothing for one like the last", () => {
    expect(menuChanges(NOW).map(({ label }) => label)).toEqual(["Added", "Changed", "Taken out"]);
    expect(menuChanges(NOW).at(-1)?.value).toBe("Jalebi");
    expect(menuChanges(comparedVersion([NEWEST, { ...NEWEST, versionNumber: 1 }], NEWEST))).toEqual(
      [],
    );
  });
});

describe("the dishes with nuts", () => {
  const withNuts = (howMany: number) => ({
    ...NOW,
    courses: NOW.courses.slice(0, 1).map((course) => ({
      ...course,
      dishes: course.dishes.map((it, at) => ({
        ...it,
        dish: { ...it.dish, marks: at < howMany ? NUTS : [] },
      })),
    })),
  });

  it("are named, and nothing is said while there are none", () => {
    expect(nutsLine(withNuts(0))).toBeNull();
    expect(nutsLine(withNuts(1))).toMatch(/ contains nuts\.$/);
    expect(nutsLine(withNuts(2))).toMatch(/ and .* contain nuts\.$/);
  });
});
