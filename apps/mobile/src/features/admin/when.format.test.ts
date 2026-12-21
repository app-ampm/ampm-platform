import { whenLabel } from "./when.format";

const NOW = new Date("2026-11-08T06:00:00Z");

describe("whenLabel", () => {
  it("names today and yesterday, then the day, then the day with its year", () => {
    expect(whenLabel("2026-11-08T04:44:00Z", NOW)).toBe("Today, 10:14");
    expect(whenLabel("2026-11-07T12:50:00Z", NOW)).toBe("Yesterday, 18:20");
    expect(whenLabel("2026-11-02T11:02:00Z", NOW)).toBe("2 Nov, 16:32");
    expect(whenLabel("2025-11-02T11:02:00Z", NOW)).toBe("2 Nov 2025, 16:32");
  });
});
