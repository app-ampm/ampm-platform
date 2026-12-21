import { whenLabel } from "./when.format";

const NOW = new Date(2026, 10, 8, 11, 30);

/** A moment on the machine's own clock, as the page reads it, so the words hold in any time zone. */
const at = (...moment: [year: number, month: number, day: number, hour: number, minute: number]) =>
  new Date(...moment).toISOString();

describe("whenLabel", () => {
  it("names today and yesterday, then the day, then the day with its year", () => {
    expect(whenLabel(at(2026, 10, 8, 10, 14), NOW)).toBe("Today, 10:14");
    expect(whenLabel(at(2026, 10, 7, 18, 20), NOW)).toBe("Yesterday, 18:20");
    expect(whenLabel(at(2026, 10, 2, 16, 32), NOW)).toBe("2 Nov, 16:32");
    expect(whenLabel(at(2025, 10, 2, 16, 32), NOW)).toBe("2 Nov 2025, 16:32");
  });
});
