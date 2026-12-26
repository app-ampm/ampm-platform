import { describe, expect, it } from "vitest";

import { standingOf } from "./item-checks.service.js";

describe("what things say of the check they stand behind (AC-13.4)", () => {
  it("is whole once every one of them is tested", () => {
    expect(standingOf(["tested"])).toBe("whole");
    expect(standingOf(["tested", "tested"])).toBe("whole");
    expect(standingOf(["tested", "installed"])).toBe("missing");
    expect(standingOf(["planned"])).toBe("missing");
  });

  it("counts none that was taken down again", () => {
    expect(standingOf(["tested", "struck"])).toBe("whole");
    expect(standingOf(["struck", "delivered"])).toBe("missing");
    expect(standingOf(["struck", "struck"])).toBe("none");
    expect(standingOf([])).toBe("none");
  });
});
