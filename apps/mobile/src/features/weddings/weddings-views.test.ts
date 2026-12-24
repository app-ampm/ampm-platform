import { hasNone, weddingsQuery, weddingsViewOption, weddingsViews } from "./weddings-views";

describe("the ways of looking at the weddings", () => {
  it("offers Mine only to someone who sees weddings that are not theirs", () => {
    expect(weddingsViews(true).map(({ label }) => label)).toEqual([
      "Coming up",
      "Mine",
      "Closing",
      "Finished",
    ]);
    expect(weddingsViews(false).map(({ view }) => view)).not.toContain("mine");
  });

  it("asks the server for the view, with the person's own only for Mine", () => {
    const asked = { search: "", userId: "u-1" };
    expect(weddingsQuery("comingUp", asked)).toEqual({ view: "coming_up" });
    expect(weddingsQuery("mine", asked)).toEqual({ view: "coming_up", leadUserId: "u-1" });
    expect(weddingsQuery("closing", asked)).toEqual({ view: "closing" });
    expect(weddingsQuery("finished", { ...asked, search: "goa" })).toEqual({
      view: "finished",
      search: "goa",
    });
  });

  it("says something of its own when it is empty", () => {
    expect(weddingsViewOption("closing").none.title).toBe("Nothing is closing");
    expect(weddingsViewOption("finished").none.title).toBe("None finished yet");
  });

  it("knows a person with no wedding in any view", () => {
    expect(hasNone({ comingUp: 0, mine: 0, closing: 0, finished: 0 })).toBe(true);
    expect(hasNone({ comingUp: 0, mine: 0, closing: 0, finished: 1 })).toBe(false);
  });
});
