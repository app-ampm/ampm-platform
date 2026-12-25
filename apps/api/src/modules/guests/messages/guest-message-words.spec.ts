import { describe, expect, it } from "vitest";

import { messageOf, needsSide, wordsFor, type MessageParts } from "./guest-message-words.js";

const NONE = { messageText: null, messageTextBride: null, messageTextGroom: null };
const everyone = { ...NONE, messageText: "For all" };
const eachSide = { ...NONE, messageTextBride: "Hers", messageTextGroom: "His" };

const parts: MessageParts = {
  type: "invitation",
  language: "en",
  household: "Sharma family",
  words: "Come",
  wedding: "Ananya & Kabir",
  settings: { rsvpPhone: "+919820011122", rsvpHours: null },
  link: "https://site.example/rsvp#k=x",
};

describe("wordsFor", () => {
  it("reads everyone the same text, or each side its own", () => {
    expect(wordsFor(everyone, "other", null)).toBe("For all");
    expect(wordsFor(eachSide, "bride", "groom")).toBe("Hers");
    expect(wordsFor(eachSide, "groom", null)).toBe("His");
  });

  it("asks whose words a household of both sides, or of neither, reads", () => {
    expect(needsSide(eachSide, "both")).toBe(true);
    expect(needsSide(eachSide, "other")).toBe(true);
    expect(needsSide(eachSide, "groom")).toBe(false);
    expect(needsSide(everyone, "both")).toBe(false);
    expect(wordsFor(eachSide, "both", null)).toBeNull();
    expect(wordsFor(eachSide, "both", "bride")).toBe("Hers");
  });
});

describe("messageOf", () => {
  it("fills the household's language with its link and whom to ring", () => {
    expect(messageOf(parts)).toEqual({
      templateKey: "guest_message.invitation",
      variables: {
        household: "Sharma family",
        words: "Come",
        wedding: "Ananya & Kabir",
        link: "https://site.example/rsvp#k=x",
        help: "Questions? Call the RSVP team on +919820011122.",
      },
    });
    expect(messageOf({ ...parts, language: "hi" }).templateKey).toBe("guest_message.invitation.hi");
  });

  it("asks for nothing in a save the date, so nothing of the link is there", () => {
    const { variables } = messageOf({ ...parts, type: "save_the_date", link: null });
    expect(Object.keys(variables)).toEqual(["household", "words", "wedding"]);
  });

  it("still goes when the number was taken away since", () => {
    expect(messageOf({ ...parts, settings: null }).variables["help"]).toBe("");
  });
});
