import { describe, expect, it } from "vitest";

import {
  effectiveWedding,
  nextWindowEnd,
  weddingAccess,
  type WeddingState,
} from "./wedding-state.js";

const NOW = new Date("2026-12-22T10:00:00.000Z");
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
const wedding = (status: WeddingState["status"], extra: Partial<WeddingState> = {}) => ({
  status,
  clientAccessUntil: null,
  archivedAt: null,
  ...extra,
});

describe("what a wedding opens for its family (matrix §3, D-307)", () => {
  it("is open from the day it is created until it is closed", () => {
    const open = ["setup", "planning", "approvals", "pre_production", "ready", "live", "closure"];
    for (const status of open as WeddingState["status"][]) {
      expect(weddingAccess(wedding(status), NOW), status).toBe("active");
    }
    expect(weddingAccess(wedding("on_hold"), NOW)).toBe("on_hold");
  });

  it("stays to be read after it closes until the window ends, to the moment", () => {
    const until = (minutes: number) => wedding("closed", { clientAccessUntil: at(minutes) });
    expect(weddingAccess(until(1), NOW)).toBe("closed_in_window");
    expect(weddingAccess(until(0), NOW)).toBe("archived");
    expect(weddingAccess(wedding("closed"), NOW)).toBe("archived");
  });

  it("opens nothing once it is archived, whatever its window says", () => {
    const archived = { archivedAt: at(-1), clientAccessUntil: at(500) };
    expect(weddingAccess(wedding("closed", archived), NOW)).toBe("archived");
  });

  it("follows the most open of a person's weddings", () => {
    const held = wedding("on_hold");
    const closed = wedding("closed", { clientAccessUntil: at(60) });
    expect(effectiveWedding([], NOW)).toBe("none");
    expect(effectiveWedding([held, wedding("planning")], NOW)).toBe("active");
    expect(effectiveWedding([closed, held], NOW)).toBe("on_hold");
    expect(effectiveWedding([wedding("closed"), closed], NOW)).toBe("closed_in_window");
  });

  it("knows when its answer runs out: the soonest window to end", () => {
    const closed = (minutes: number) => wedding("closed", { clientAccessUntil: at(minutes) });
    expect(nextWindowEnd([closed(90), closed(30), closed(-5)], NOW)).toEqual(at(30));
    expect(nextWindowEnd([wedding("planning"), wedding("on_hold")], NOW)).toBeNull();
  });
});
