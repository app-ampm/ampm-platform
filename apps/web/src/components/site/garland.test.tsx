import { markupOf } from "@ampm/web-forms/testing";
import { describe, expect, it } from "vitest";

import { Garland } from "./garland";

describe("Garland", () => {
  it("draws a flower for each step, and says in words how far along it is", () => {
    const html = markupOf(<Garland steps={6} done={3} label="Step 3 of 6" />);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Step 3 of 6"');
    const bloomed = (done: number) => markupOf(<Garland steps={6} done={done} label="" />);
    expect(new Set([0, 3, 6].map(bloomed)).size).toBe(3);
  });
});
