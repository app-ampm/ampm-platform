import { updateWords } from "./update-words";

describe("updateWords (D-462)", () => {
  it("says nothing to an app that is new enough", () => {
    expect(updateWords("none", "ios")).toBeNull();
  });

  it("asks a phone to update, and a browser to open the page again", () => {
    expect(updateWords("needed", "ios")?.press).toBe("Update AMPM");
    expect(updateWords("needed", "web")?.press).toBe("Reload the page");
  });

  it("lets a phone without a signal try again", () => {
    expect(updateWords("not_got", "ios")).toEqual({
      title: "We couldn’t get the newest AMPM.",
      press: "Try again",
    });
  });

  it("names the store of the phone where the update isn't to be had here", () => {
    expect(updateWords("in_store", "ios")?.title).toContain("the App Store");
    expect(updateWords("in_store", "android")?.title).toContain("the Play Store");
    expect(updateWords("in_store", "ios")?.press).toBeNull();
  });
});
