import { describe, expect, it } from "vitest";
import { isAppError } from "@ampm/core";

import { assertAsSeen, ChangedMeanwhile } from "./as-seen.js";

const row = { version: 3, status: "in_progress" };

describe("assertAsSeen", () => {
  it("holds a change to the version it was made on", () => {
    expect(() => assertAsSeen(row, { version: 3 })).not.toThrow();
    expect(() => assertAsSeen(row, { version: 2 })).toThrow(ChangedMeanwhile);
  });

  it("holds one from a phone only to where the record stood", () => {
    expect(() => assertAsSeen(row, { seen: "in_progress" })).not.toThrow();
    expect(() => assertAsSeen(row, { seen: "pending" })).toThrow(/changed this meanwhile/);
  });

  it("answers as any other conflict, and says what stands", () => {
    const clash = new ChangedMeanwhile("done");
    expect(isAppError(clash) && clash.status).toBe(409);
    expect(clash.stands).toBe("done");
  });
});
