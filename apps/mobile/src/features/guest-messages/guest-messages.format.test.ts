import type { GuestMessage } from "@ampm/core";

import {
  batchChip,
  batchName,
  checkNotes,
  failedWords,
  homesWords,
  messageChip,
  messageLine,
  openedShare,
  openedWords,
  reachedHomes,
  sendInvitationHref,
  sentBatchHref,
  waysWords,
  whoWords,
} from "./guest-messages.format";
import {
  AT_HAND,
  batchFixture,
  BY_AMAN,
  checkFixture,
  FAILED,
  HALF_WAY,
  messageFixture,
} from "./guest-messages.test-utils";

const NOW = new Date("2026-11-10T06:30:00.000Z");
/** Noon by the clock of whoever reads it, wherever this runs. */
const NOON = new Date(2026, 10, 6, 12, 0).toISOString();
const { counts } = batchFixture();

describe("a batch in words (D-373)", () => {
  it("says to whom it went, and how many opened it where that is known", () => {
    expect(whoWords(batchFixture())).toBe("Groom’s side");
    const who = { side: null, language: null, unansweredOnly: false } as const;
    expect(whoWords({ who })).toBe("Everybody");
    expect(openedWords({ opened: 104 })).toBe("104 opened");
    expect(openedWords({ opened: null })).toBeNull();
  });

  it("is called by what went and to whom", () => {
    expect(batchName(batchFixture())).toBe("Save the date, groom’s side");
    const who = { side: null, language: "hi", unansweredOnly: true } as const;
    expect(batchName(batchFixture({ who }))).toBe("Save the date, not answered yet, in Hindi");
  });

  it.each([
    ["scheduled", "Goes 6 November at 12:00"],
    ["sending", "On its way"],
    ["by_hand", "2 to send by hand"],
    ["done", "Sent"],
    ["cancelled", "Called off"],
  ] as const)("says where it is while it is %s", (state, label) => {
    const batch = { ...HALF_WAY, state, sendAt: NOON };
    expect(batchChip(batch, NOW).label).toBe(label);
  });

  it("counts what was opened of what went, and says nothing where nothing can say so", () => {
    expect(openedShare(counts)).toBe(0.95);
    expect(openedShare({ ...counts, opened: null })).toBeNull();
    expect(openedShare({ ...counts, sent: 0, delivered: 0, opened: 0 })).toBeNull();
  });

  it("counts one as one", () => {
    expect([homesWords(1), homesWords(2)]).toEqual(["1 home", "2 homes"]);
    expect([failedWords(1), failedWords(9)]).toEqual([
      "1 message didn’t arrive",
      "9 messages didn’t arrive",
    ]);
  });
});

describe("one household's message in words", () => {
  it("says to whom, how, by whom and when", () => {
    expect(messageLine(messageFixture(), NOW)).toBe("Rohan Kapoor. Email, 6 November");
    expect(messageLine(AT_HAND, NOW)).toBe("Dev Mehta. WhatsApp by hand");
    expect(messageLine(BY_AMAN, NOW)).toBe("Dev Mehta. WhatsApp by Aman, 7 November");
    expect(messageLine(FAILED, NOW)).toBe("Sunita Rao. The email came back");
    const nobody: GuestMessage = { ...FAILED, to: null, reason: "no_address" };
    expect(messageLine(nobody, NOW)).toBe("No number or email we can use");
  });

  it("says opened over anything else, once its link was", () => {
    expect(messageChip(AT_HAND).label).toBe("Send it by hand");
    const openedAt = "2026-11-08T06:30:00.000Z";
    expect(messageChip({ status: "sent", openedAt }).label).toBe("Opened");
  });
});

describe("what a batch would do", () => {
  it("says how each home is reached, and leaves out those nobody can reach", () => {
    expect(waysWords(checkFixture())).toBe(
      "60 by WhatsApp, 10 by email and 3 for you to send by hand",
    );
    expect(waysWords({ byWhatsapp: 0, byEmail: 4, byHand: 0 })).toBe("4 by email");
    expect(reachedHomes(checkFixture())).toBe(73);
  });

  it("says who is left out, and who has nothing to answer", () => {
    expect(checkNotes(checkFixture({ unreachable: 0 }))).toEqual([]);
    expect(checkNotes({ unreachable: 1, haveItAlready: 2, askedToNothing: 1 })).toEqual([
      "1 home has no number or email we can use. They show under “Didn’t arrive”.",
      "2 homes have it already.",
      "1 home isn’t asked to any function yet, so there is nothing to answer.",
    ]);
  });
});

it("knows where its pages are", () => {
  expect(sendInvitationHref("w-1")).toEqual({
    pathname: "/weddings/[projectId]/invitations/send",
    params: { projectId: "w-1" },
  });
  expect(sendInvitationHref("w-1", "i-1")).toMatchObject({ params: { invitation: "i-1" } });
  expect(sentBatchHref("w-1", "b-1")).toEqual({
    pathname: "/weddings/[projectId]/invitations/sent/[batchId]",
    params: { projectId: "w-1", batchId: "b-1" },
  });
});
