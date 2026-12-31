import { describe, expect, it } from "vitest";

import { ownNotificationsPath } from "./use-own-notifications";

describe("ownNotificationsPath", () => {
  it("is the first page of the caller's own inbox", () => {
    expect(ownNotificationsPath(undefined)).toBe("/me/notifications?limit=30");
  });

  it("carries the cursor of the next page", () => {
    expect(ownNotificationsPath("c1", { limit: 20 })).toBe("/me/notifications?cursor=c1&limit=20");
  });

  it("asks for what is not seen yet, and for one kind", () => {
    expect(ownNotificationsPath(undefined, { unread: true, topic: "plan" })).toBe(
      "/me/notifications?limit=30&unread=true&topic=plan",
    );
  });
});
