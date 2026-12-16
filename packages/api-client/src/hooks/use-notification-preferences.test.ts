import { describe, expect, it } from "vitest";

import { topicPreferencePath } from "./use-notification-preferences";

describe("topicPreferencePath", () => {
  it("addresses one topic of the caller's own preferences", () => {
    expect(topicPreferencePath("requests")).toBe("/me/notification-preferences/requests");
  });

  it("escapes what is not a plain key", () => {
    expect(topicPreferencePath("a/b")).toBe("/me/notification-preferences/a%2Fb");
  });
});
