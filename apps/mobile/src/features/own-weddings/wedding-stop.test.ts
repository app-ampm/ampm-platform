import type { ClientWeddingView } from "@ampm/core";

import { OWN_WEDDING } from "./own-weddings.fixtures";
import { weddingStop } from "./wedding-stop";

const wedding = (over: Partial<ClientWeddingView>): ClientWeddingView => ({
  ...OWN_WEDDING,
  ...over,
});

describe("weddingStop (D-307)", () => {
  it("is nothing while the wedding is under way", () => {
    expect(weddingStop(wedding({}), true)).toBeNull();
    expect(weddingStop(wedding({ status: "live" }), true)).toBeNull();
  });

  it("gives AMPM's message first, then what they can still do", () => {
    const held = wedding({ status: "on_hold", holdMessage: "Back after the holidays." });
    expect(weddingStop(held, true)).toEqual({
      title: "Your wedding is on hold",
      chip: "On hold",
      message:
        "Back after the holidays.\nYou can still read everything. Nothing can change until we start again.",
    });
    expect(weddingStop({ ...held, holdMessage: null }, true)?.message).toBe(
      "You can still read everything. Nothing can change until we start again.",
    );
  });

  it("names the wedding when they have more than one, and says when one is finished", () => {
    expect(weddingStop(wedding({ status: "on_hold" }), false)?.title).toBe(
      "Ananya & Kabir is on hold",
    );
    expect(weddingStop(wedding({ status: "closed" }), true)?.title).toBe(
      "Your wedding is finished",
    );
  });

  it("CP-41: says when AMPM closed it, and until when it is read", () => {
    const days = { closedOn: "2027-02-14", readUntil: "2027-05-14" };
    expect(weddingStop(wedding({ status: "closed", ...days }), true)?.message).toMatch(
      /^AMPM closed it on 14 February 2027\. You can read everything here until 14 May 2027, so download/,
    );
  });
});
