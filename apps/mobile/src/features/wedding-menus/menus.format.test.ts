import type { MenuCourses } from "@ampm/core";

import { comparedVersion } from "@/features/menus/compared-version";

import {
  asksFor,
  changesLine,
  familyWords,
  leftOut,
  madeWords,
  menuChip,
  menuLine,
  menuSpoken,
  menusStanding,
  plateSum,
  servedWords,
  shareBlocker,
  sizeWords,
  suitsWords,
} from "./menus.format";
import {
  AGREED,
  answered,
  AWAY,
  dish,
  DRAFTED,
  EVERY,
  FIRST,
  FOR_NOTHING,
  listed,
  menuFixture,
  NOT_WRITTEN,
  NUMBERS,
  SECOND,
  versionFixture,
  WITH_FAMILY,
} from "./wedding-menus.test-utils";

/* What the team reads about a menu (TW-35, D-379). */

const NOW = new Date("2026-11-09T06:30:00.000Z");

describe("a menu's panel", () => {
  it.each([
    [
      WITH_FAMILY,
      "With the family",
      "Shared 6 November by Ritu, version 2.",
      "7 dishes, 251 coming",
    ],
    [DRAFTED, "Only the team sees it", "Royal Rajasthani.", "6 dishes, 251 coming"],
    [NOT_WRITTEN, "Only the team sees it", "Nobody has written it yet.", "251 coming"],
  ] as const)("says where it stands and how much is on it", (menu, chip, line, size) => {
    expect(menuChip(listed(menu), NOW).label).toBe(chip);
    expect(menuLine(listed(menu), NOW)).toBe(line);
    expect(sizeWords(listed(menu))).toBe(size);
  });

  it("has what the family said, and nothing but that it is put away once it is", () => {
    const changes = menuFixture({
      versions: [versionFixture(answered("revision_requested", "Less chilli"))],
    });
    expect(menuLine(listed(changes), NOW)).toBe("“Less chilli”");
    expect(menuChip(listed(AGREED), NOW).label).toBe("Approved 4 Nov");
    expect(menuChip(listed(AWAY), NOW).label).toBe("Put away");
  });

  it("leaves out numbers nobody may read, or that there are none of", () => {
    expect(sizeWords({ ...listed(DRAFTED), numbers: null })).toBe("6 dishes");
    expect(sizeWords({ ...listed(DRAFTED), numbers: { ...NUMBERS, invited: 0 } })).toBe("6 dishes");
    expect(sizeWords({ current: null, numbers: null })).toBeNull();
  });

  it("is said once, whole", () => {
    expect(menuSpoken(listed(WITH_FAMILY), NOW)).toBe(
      "Wedding dinner, Pheras, Sunday 14 February, Version 2, With the family, 7 dishes, 251 coming, Shared 6 November by Ritu, version 2.",
    );
  });

  it("says when its function is off, and how many wait for the family", () => {
    expect(servedWords(FOR_NOTHING.function)).toBe("Farewell brunch, which is off");
    expect(menusStanding(EVERY)).toBe("4 menus, 1 with the family, 1 they said yes to");
  });
});

describe("what a version changes", () => {
  const { versions } = WITH_FAMILY;
  const second = versions[0]!;
  const first = versions[1]!;

  it("is told dish by dish, against the version before it", () => {
    const compared = comparedVersion(versions, second);
    expect(compared.since).toBe(1);
    expect(
      compared.courses.flatMap(({ dishes }) =>
        dishes.flatMap(({ dish: { name }, change }) => (change ? [`${name}: ${change}`] : [])),
      ),
    ).toEqual(["Pani puri: new", "Kadhi pakora: changed", "Malpua: new"]);
    expect(changesLine(compared)).toBe("3 changes since version 1. No longer on it: Jalebi.");
  });

  it("is nothing for the first, and says so of one that serves the same", () => {
    expect(changesLine(comparedVersion(versions, first))).toBeNull();
    const same = [{ ...second, courses: first.courses }, first];
    expect(changesLine(comparedVersion(same, same[0]!))).toBe("The same dishes as version 1.");
  });

  it("says one change, and only what is gone, in words of their own", () => {
    const with1 = (courses: MenuCourses) => [{ ...second, courses }, first];
    const one = with1([...FIRST, { name: "Late", dishes: [dish("Maggi")] }]);
    expect(changesLine(comparedVersion(one, one[0]!))).toBe("1 change since version 1.");
    const fewer = with1(FIRST.slice(0, 2));
    expect(changesLine(comparedVersion(fewer, fewer[0]!))).toBe("No longer on it: Jalebi, Kulfi.");
  });
});

describe("where a version stands with the family", () => {
  it("says who shared it and until when, or what they said", () => {
    const [waiting] = WITH_FAMILY.versions;
    if (!waiting) throw new Error("no version");
    expect(familyWords(waiting, NOW)).toBe(
      "Shared 6 November by Ritu. They have until 13 November.",
    );
    expect(familyWords({ ...waiting, answerBy: null }, NOW)).toBe("Shared 6 November by Ritu.");
    expect(familyWords(versionFixture(answered("approved")), NOW)).toBe(
      "Rhea Sharma said yes on 4 November.",
    );
  });
});

describe("a dish", () => {
  it("says whom it suits, and apart from that what is in it", () => {
    const kulfi = dish("Kulfi", {
      description: "Saffron",
      marks: ["jain", "contains_nuts"],
      isLiveCounter: true,
    });
    expect(suitsWords(kulfi)).toBe("Veg, Jain, contains nuts");
    expect(madeWords(kulfi)).toBe("Saffron. Live counter");
    expect(suitsWords(dish("Laal maas", { food: "non_veg" }))).toBe("Non-veg");
    expect(madeWords(dish("Naan"))).toBeNull();
  });
});

describe("what keeps a draft from the family", () => {
  it("is a menu with nothing on it, or a function that is off", () => {
    expect(shareBlocker(DRAFTED, { courses: [] })?.title).toBe("Add the dishes first");
    expect(shareBlocker(FOR_NOTHING, { courses: FIRST })?.title).toBe(
      "Farewell brunch no longer goes ahead",
    );
    expect(shareBlocker(DRAFTED, { courses: FIRST })).toBeNull();
  });

  it("is told with what they see, and what stays with the team", () => {
    expect(asksFor({ courses: FIRST })).toMatch(/^They see all 6 dishes, .*stays with the team\.$/);
    expect(asksFor({ courses: FIRST.slice(0, 1) })).toMatch(/^They see the one dish,/);
  });
});

describe("the numbers beside a menu", () => {
  it("add up a plate for all who come", () => {
    expect(plateSum(WITH_FAMILY)).toBe("₹8,53,400");
    expect(plateSum(NOT_WRITTEN)).toBeNull();
    expect(plateSum({ ...WITH_FAMILY, numbers: null })).toBeNull();
    expect(plateSum({ ...WITH_FAMILY, numbers: { ...NUMBERS, coming: 0 } })).toBeNull();
  });

  it("find those who come with nothing marked for them", () => {
    expect(leftOut(NUMBERS, FIRST)).toEqual([
      "11 guests eat Jain food, and no dish is marked Jain.",
    ]);
    expect(leftOut(NUMBERS, SECOND)).toEqual([]);
    const oneVegan = { ...NUMBERS, diets: [{ diet: "vegan" as const, guests: 1 }] };
    expect(leftOut(oneVegan, SECOND)).toEqual([
      "1 guest eats Vegan food, and no dish is marked Vegan.",
    ]);
    // Nothing to say while nothing is written, or to whoever reads no numbers.
    expect(leftOut(NUMBERS, [])).toEqual([]);
    expect(leftOut(null, FIRST)).toEqual([]);
  });
});
