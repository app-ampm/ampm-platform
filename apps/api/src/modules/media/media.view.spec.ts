import { mediaGalleryItem } from "@ampm/core";
import { describe, expect, it } from "vitest";

import { requestContext, type RequestContext } from "../../common/request-context.js";
import { toGalleryItem } from "./media.view.js";

const ROW: Parameters<typeof toGalleryItem>[0] = {
  id: "0198c1f0-0000-7000-8000-000000000001",
  kind: "image",
  caption: null,
  rightsStatus: "owned",
  purpose: null,
  subjectId: null,
  thumbnailKey: "a.thumb.webp",
  webKey: "a.web.webp",
};
const BASE: RequestContext = { requestId: "request-1", ip: null, principal: null, access: null };
const seenBy = (caller: Partial<RequestContext>) =>
  requestContext.run({ ...BASE, ...caller }, () => toGalleryItem(ROW, (key) => `signed:${key}`));

describe("toGalleryItem", () => {
  it("links the middle copy for an app that leaves out what it doesn't know", () => {
    expect(seenBy({ takesNewFields: true }).mediumUrl).toBe("signed:a.medium.webp");
  });

  it("gives an app from before it what that app knows, for it takes nothing else", () => {
    expect(Object.keys(seenBy({}))).not.toContain("mediumUrl");
  });

  it("can be read by an app that is newer than the API", () => {
    expect(mediaGalleryItem.safeParse(seenBy({})).success).toBe(true);
  });
});
