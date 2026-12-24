import { TASK_STEPS_MAX } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { peopleTouched } from "./people-touched.js";

const [ARJUN, PRIYA, OMAR, FAMILY] = ["arjun", "priya", "omar", "family"];
const lookers = {
  leadId: ARJUN,
  openers: new Set([ARJUN, PRIYA]),
  changedByUserId: FAMILY,
};

describe("peopleTouched", () => {
  it("gives each person their own work, and whoever runs the wedding a look even with none", () => {
    const work = [
      { ownerId: PRIYA, title: "Book the tent" },
      { ownerId: PRIYA, title: "Contract: Sound and lights" },
    ];
    expect(peopleTouched(work, lookers)).toEqual([
      { userId: ARJUN, steps: [] },
      { userId: PRIYA, steps: ["Book the tent", "Contract: Sound and lights"] },
    ]);
  });

  it("gives whoever runs the wedding what belongs to nobody, or to somebody who has left it", () => {
    const work = [
      { ownerId: OMAR, title: "Taste the menu" },
      { ownerId: null, title: "Payment: Booking" },
    ];
    expect(peopleTouched(work, lookers)).toEqual([
      { userId: ARJUN, steps: ["Taste the menu", "Payment: Booking"] },
    ]);
  });

  it("asks whoever made the change only about work of their own", () => {
    const byArjun = { ...lookers, changedByUserId: ARJUN };
    expect(peopleTouched([], byArjun)).toEqual([]);
    expect(peopleTouched([{ ownerId: PRIYA, title: "Book the tent" }], byArjun)).toEqual([
      { userId: PRIYA, steps: ["Book the tent"] },
    ]);
    expect(peopleTouched([{ ownerId: ARJUN, title: "Call the hotel" }], byArjun)).toEqual([
      { userId: ARJUN, steps: ["Call the hotel"] },
    ]);
  });

  it("keeps to as many steps as a task takes, and says how many more there are", () => {
    const work = Array.from({ length: TASK_STEPS_MAX + 5 }, (_, index) => ({
      ownerId: ARJUN,
      title: `Task ${index + 1}`,
    }));
    const [{ steps } = { steps: [] }] = peopleTouched(work, lookers);
    expect(steps).toHaveLength(TASK_STEPS_MAX);
    expect(steps.at(-1)).toBe("And 6 more");
  });
});
