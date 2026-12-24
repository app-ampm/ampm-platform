import type { VersionStatus } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { currentVersionOf, lastSeenVersionOf, versionsStanding } from "./shown-versions";

/* What a family is shown version by version: which version counts, and where that puts the record (D-336, D-338). */

const versions = (...statuses: VersionStatus[]) =>
  statuses.map((status, index) => ({ status, versionNumber: index + 1 }));

describe("where a record's versions put it", () => {
  it.each([
    [[], "not_started"],
    [["draft"], "with_team"],
    [["shared"], "with_family"],
    [["revision_requested"], "with_team"],
    [["rejected"], "with_team"],
    [["withdrawn"], "with_team"],
    [["approved"], "agreed"],
    // The one they are deciding on counts before the one the team has begun.
    [["shared", "draft"], "with_family"],
    [["approved", "draft"], "with_team"],
    [["approved", "shared"], "with_family"],
    [["approved", "rejected"], "with_team"],
    // Taking back the newer one leaves what they agreed to.
    [["approved", "withdrawn"], "agreed"],
    [["superseded", "approved"], "agreed"],
  ] satisfies [VersionStatus[], string][])("%j is %s", (statuses, expected) => {
    expect(versionsStanding(versions(...statuses))).toBe(expected);
  });

  it("does not depend on the order they are read in", () => {
    expect(versionsStanding(versions("approved", "rejected").toReversed())).toBe("with_team");
  });
});

describe("the version that counts", () => {
  const at = (...statuses: VersionStatus[]) =>
    currentVersionOf(versions(...statuses))?.versionNumber;
  const seen = (...statuses: VersionStatus[]) =>
    lastSeenVersionOf(versions(...statuses))?.versionNumber;

  it("is the one that decides where the record stands", () => {
    expect(at()).toBeUndefined();
    expect(at("shared", "draft")).toBe(1);
    expect(at("approved", "draft")).toBe(2);
    expect(at("approved", "withdrawn")).toBe(1);
    expect(at("superseded", "withdrawn")).toBe(2);
  });

  it("is, for the family, the newest they can look at, whatever they said of it", () => {
    expect(seen("superseded", "shared")).toBe(2);
    expect(seen("approved")).toBe(1);
    expect(seen("superseded", "revision_requested", "draft")).toBe(2);
    expect(seen("superseded", "withdrawn")).toBe(1);
  });

  it("is none for the family while they were shown none", () => {
    expect(seen("draft")).toBeUndefined();
    expect(seen("withdrawn")).toBeUndefined();
    expect(seen()).toBeUndefined();
  });
});
