import { setTimeout as wait } from "node:timers/promises";

import { describe, expect, it } from "vitest";

import { ProcessFigures } from "./process-figures.js";

describe("ProcessFigures", () => {
  const lateness = (figures: ProcessFigures) =>
    figures.read().find(({ name }) => name.endsWith("event_loop_delay_seconds"))?.value ?? -1;

  it("tells how late the event loop was since it was last asked, not since the start", async () => {
    const figures = new ProcessFigures();
    expect(lateness(figures)).toBe(0);
    await wait(50);
    const from = performance.now();
    while (performance.now() - from < 300);
    await wait(50);
    expect(lateness(figures)).toBeGreaterThan(0.2);
    await wait(200);
    expect(lateness(figures)).toBeLessThan(0.2);
  });
});
