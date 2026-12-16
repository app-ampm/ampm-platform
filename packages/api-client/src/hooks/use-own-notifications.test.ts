import { describe, expect, it } from "vitest";

import { ownNotificationsPath } from "./use-own-notifications";

describe("ownNotificationsPath", () => {
  it("is the first page of the caller's own inbox", () => {
    expect(ownNotificationsPath(undefined, 30)).toBe("/me/notifications?limit=30");
  });

  it("carries the cursor of the next page", () => {
    expect(ownNotificationsPath("c1", 20)).toBe("/me/notifications?cursor=c1&limit=20");
  });
});
