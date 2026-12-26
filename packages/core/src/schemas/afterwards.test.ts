import { describe, expect, it } from "vitest";

import { siteOf } from "../gallery-site";
import { feedbackRequest, galleryRequest } from "./afterwards";

const urlOf = (url: string) =>
  galleryRequest.safeParse({ gallery: { url, note: null } }).data?.gallery?.url ?? null;

describe("the link to a family's photos (D-428)", () => {
  it("is a whole https address", () => {
    const url = "https://photos.example.com/rhea-aarav?key=1";
    expect(urlOf(`  ${url} `)).toBe(url);
    expect(galleryRequest.parse({ gallery: null })).toEqual({ gallery: null });
  });

  it.each([
    "photos.example.com",
    "http://photos.example.com",
    "javascript:alert(1)",
    "https://",
    "https://localhost/photos",
    // The name of one site in front of the address of another.
    "https://photos.example.com@elsewhere.example",
    `https://photos.example.com/${"a".repeat(2048)}`,
  ])("isn't %s", (url) => {
    expect(urlOf(url)).toBeNull();
  });

  it("names the site it opens", () => {
    expect(siteOf("https://www.photos.example.com:8443/a/b?c=d")).toBe("photos.example.com");
    expect(siteOf("https://Photos.Example.com")).toBe("photos.example.com");
  });
});

describe("what a family tells AMPM", () => {
  it("is one to five, and words only where there are some", () => {
    const given = { rating: 4, keepDoing: null, mayQuote: false };
    expect(feedbackRequest.parse(given)).toEqual(given);
    for (const rating of [0, 6, 3.5]) {
      expect(feedbackRequest.safeParse({ ...given, rating }).success, String(rating)).toBe(false);
    }
    expect(feedbackRequest.safeParse({ rating: 4, keepDoing: null }).success).toBe(false);
  });
});
