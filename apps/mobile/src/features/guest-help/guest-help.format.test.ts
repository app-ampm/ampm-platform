import {
  helpChip,
  helpLine,
  helpTitle,
  holderWords,
  likeWords,
  linkWords,
  timesWords,
  underLine,
  waited,
} from "./guest-help.format";
import { AMAN_ID, changeCall, linkCall, notFoundCall } from "./guest-help.test-utils";

const AMAN = { id: AMAN_ID, name: "Aman Verma" };

describe("the words of guest help", () => {
  it("says over the page how many wait", () => {
    expect(helpTitle(undefined)).toBe("Guest help");
    expect(helpTitle({ open: 0, yours: 0 })).toBe("No guest needs help");
    expect(helpTitle({ open: 1, yours: 0 })).toBe("One guest needs help");
    expect(helpTitle({ open: 4, yours: 1 })).toBe("Four guests need help");
  });

  it("says what each needs, in their own words where they wrote any", () => {
    expect(helpLine(changeCall())).toBe("Meera can’t come to the Haldi after all.");
    expect(helpLine(notFoundCall())).toBe("They couldn’t find their invitation");
    expect(helpLine(linkCall)).toBe("Their link has stopped working");
  });

  it("says who has it, and nobody while nobody does", () => {
    expect(holderWords(notFoundCall(), AMAN_ID)).toBeNull();
    const taken = notFoundCall({ takenBy: AMAN });
    expect(underLine(taken, AMAN_ID)).toBe("Vikram Das. With you");
    expect(underLine(taken, "somebody else")).toBe("Vikram Das. With Aman");
  });

  it("says how each stands", () => {
    expect(helpChip(notFoundCall()).label).toBe("Waiting");
    expect(helpChip(notFoundCall({ takenBy: AMAN })).label).toBe("Being helped");
    expect(helpChip(notFoundCall({ takenBy: AMAN, status: "resolved" })).label).toBe("Sorted");
    expect(helpChip(notFoundCall({ status: "closed" })).label).toBe("Closed");
  });

  it("tells two households of one name apart", () => {
    const [byNumber, byName] = notFoundCall().maybe.map(likeWords);
    expect(byNumber).toBe("Rohan Kapoor has this number. 3 people, groom’s side");
    expect(byName).toBe("Vikram Iyer. 1 person, bride’s side");
  });

  it("says which link they came from, how often they asked and how long ago", () => {
    expect(linkWords(notFoundCall())).toBe("The groom’s side’s link");
    expect(linkWords(notFoundCall({ link: { scope: "wedding", side: null } }))).toBe(
      "The wedding’s link",
    );
    expect(linkWords(changeCall())).toBe("Their own link");
    expect([1, 2, 5].map(timesWords)).toEqual(["Once", "Twice", "5 times"]);
    const now = new Date("2026-11-05T09:10:00.000Z");
    expect(waited(notFoundCall(), now)).toBe("3 h");
    // A server a second ahead of this device is not a wait of less than nothing.
    expect(waited(notFoundCall({ createdAt: "2026-11-05T09:10:30.000Z" }), now)).toBe("0 min");
  });
});
