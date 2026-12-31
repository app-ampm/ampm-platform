import {
  helpEnd,
  helpLine,
  helpTitle,
  likeWords,
  linkWords,
  reachWords,
  timesWords,
  underLine,
  waited,
} from "./guest-help.format";
import { AMAN_ID, changeCall, linkCall, notFoundCall } from "./guest-help.test-utils";

const AMAN = { id: AMAN_ID, name: "Aman Verma" };
const NOW = new Date("2026-11-05T09:10:00.000Z");

describe("the words of guest help", () => {
  it("says over an open one who it is and what they need", () => {
    expect(helpTitle(notFoundCall())).toBe("We couldn’t find Vikram Das");
    expect(helpTitle(linkCall)).toBe("Sunita Rao needs a new link");
    expect(helpTitle(changeCall())).toBe("Rohan Kapoor asks for a change");
    expect(helpTitle(changeCall({ kind: "question" }))).toBe("Rohan Kapoor has a question");
  });

  it("lists each by their own words where they wrote any, over who wrote them", () => {
    expect(helpLine(changeCall())).toBe("Meera can’t come to the Haldi after all.");
    expect(underLine(changeCall())).toBe("Rohan Kapoor");
    expect(helpLine(notFoundCall())).toBe("We couldn’t find Vikram Das");
    expect(underLine(notFoundCall())).toBe("Asked twice, from the groom’s side’s link");
    expect(underLine(linkCall)).toBe("From the groom’s side’s link");
  });

  it("says who has it and since when, or how and when it was settled", () => {
    const nobody = { label: "Nobody has it", tone: "danger", under: "3 hours" };
    expect(helpEnd(notFoundCall(), AMAN_ID, NOW)).toEqual(nobody);
    const taken = notFoundCall({ takenBy: AMAN });
    expect(helpEnd(taken, AMAN_ID, NOW).label).toBe("With you");
    expect(helpEnd(taken, "somebody else", NOW).label).toBe("With Aman");
    const resolvedAt = "2026-11-04T07:00:00.000Z";
    const sorted = { label: "Sorted", tone: "success", under: "4 November" };
    expect(helpEnd(notFoundCall({ status: "resolved", resolvedAt }), AMAN_ID, NOW)).toEqual(sorted);
    expect(helpEnd(notFoundCall({ status: "closed", resolvedAt }), AMAN_ID, NOW).label).toBe(
      "Closed",
    );
  });

  it("tells two households of one name apart", () => {
    const [byNumber, byName] = notFoundCall().maybe.map(likeWords);
    expect(byNumber).toBe("Rohan Kapoor has this number. 3 people, groom’s side");
    expect(byName).toBe("Vikram Iyer. 1 person, bride’s side");
  });

  it("says how to reach them, by the way they asked for", () => {
    expect(reachWords(notFoundCall())).toBe(
      "They gave +911234567001 and came from the groom’s side’s link.",
    );
    expect(reachWords(notFoundCall({ phone: null }))).toBe(
      "They came from the groom’s side’s link.",
    );
    expect(reachWords(changeCall())).toBe("+911234567001. They’d like a WhatsApp message.");
    expect(reachWords(changeCall({ answerBy: "email" }))).toBe(
      "rohan@example.com. They’d like an email.",
    );
  });

  it("says which link they came from, how often they asked and how long ago", () => {
    expect(linkWords(notFoundCall({ link: { scope: "wedding", side: null } }))).toBe(
      "the wedding’s link",
    );
    expect(linkWords(changeCall())).toBe("their own link");
    expect([1, 2, 5].map(timesWords)).toEqual(["once", "twice", "5 times"]);
    const wait = (createdAt: string) => waited({ createdAt }, NOW);
    expect(wait("2026-11-05T06:00:00.000Z")).toBe("3 hours");
    expect(wait("2026-11-05T09:09:00.000Z")).toBe("1 minute");
    expect(wait("2026-11-03T06:00:00.000Z")).toBe("2 days");
    // A server a second ahead of this device is not a wait of less than nothing.
    expect(wait("2026-11-05T09:10:30.000Z")).toBe("Just now");
  });
});
