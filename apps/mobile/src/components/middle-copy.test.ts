import { middleCopy } from "./middle-copy";

const webUrl = "https://media.test/web.jpg";

describe("middleCopy", () => {
  it("is the photo's middle copy, and the large one while the API has no other", () => {
    expect(middleCopy({ webUrl, mediumUrl: "https://media.test/medium.jpg" })).toMatch(/medium/);
    expect(middleCopy({ webUrl })).toBe(webUrl);
  });
});
