import type { ClientApproval } from "@ampm/core";

import { FLOWERS_ASK, LINE_ID } from "../own-weddings/family-budget.fixtures";
import { answered, APPROVAL, KABIR, LATER, SECOND_YES, YOU } from "./approvals.fixtures";
import { STAGE } from "../family-designs/family-designs.fixtures";
import { SUITE } from "../family-invitations/family-invitations.fixtures";
import { familyMenuHref } from "../own-weddings/own-wedding.format";
import { LUMEN, LUMEN_PRICE } from "../family-vendors/family-vendors.fixtures";
import {
  alsoSeenBy,
  answeredBy,
  approvalHref,
  approvalsLine,
  approvalsTitle,
  decideNote,
  dueLabel,
  neededAfterYours,
  othersTurn,
  recordedFor,
  stepWords,
  versionLine,
  yoursFirst,
} from "./approvals.format";

const NOW = new Date("2026-12-22T06:30:00.000Z");
const you = YOU.id;
const plain = (words: string | undefined): string | undefined => words?.replaceAll("\u00A0", " ");
const yours = answered({ id: KABIR.id, approver: YOU });

describe("who answers (D-317, D-318)", () => {
  it("names the reader first, and two who share a first name in full", () => {
    const both = { ...SECOND_YES, answers: [answered(), yours] };
    expect(answeredBy(both, you)).toBe("You and Kabir");
    const cousin = { ...KABIR, name: "Ananya Malhotra" };
    const cousins: ClientApproval = {
      ...APPROVAL,
      approvers: [YOU, cousin],
      answers: [answered({ approver: cousin })],
    };
    expect(answeredBy(cousins, you)).toBe("Ananya Malhotra");
  });

  it("says who else reads the words that go with an answer", () => {
    expect(alsoSeenBy(APPROVAL, you)).toBe("Kabir will see this too.");
    expect(alsoSeenBy({ ...APPROVAL, approvers: [YOU] }, you)).toBe("");
  });

  it("names whose yes is still needed only while both must, and nobody has", () => {
    expect(neededAfterYours(APPROVAL, you)).toBeNull();
    expect(neededAfterYours({ ...SECOND_YES, answers: [] }, you)).toBe("Kabir");
    expect(neededAfterYours(SECOND_YES, you)).toBeNull();
  });

  it("names those AMPM wrote an answer down for", () => {
    const byHand = { ...APPROVAL, answers: [answered({ recordedByAmpm: true })] };
    expect(recordedFor(byHand, you)).toBe("Kabir");
    expect(recordedFor(SECOND_YES, you)).toBeNull();
  });
});

describe("whose turn it is", () => {
  it("is the reader's while they can answer, and nobody's once it is settled", () => {
    expect(othersTurn(APPROVAL, you)).toBeNull();
    expect(othersTurn({ ...APPROVAL, status: "approved", canDecide: false }, you)).toBeNull();
  });

  it("is the other's once the reader has said yes", () => {
    const waiting = { ...SECOND_YES, answers: [yours], canDecide: false };
    expect(othersTurn(waiting, you)).toEqual({
      title: "You said yes",
      message: "We’re waiting for Kabir to say yes too.",
      chip: "Waiting for Kabir",
    });
  });

  it("is theirs who decide, for a reader who doesn't", () => {
    const theirs = { ...APPROVAL, approvers: [KABIR], canDecide: false };
    expect(othersTurn(theirs, you)?.title).toBe("Kabir decides this one");
    const nobody = { ...APPROVAL, approvers: [], canDecide: false };
    expect(othersTurn(nobody, you)).toMatchObject({
      title: "Someone else decides this one",
      chip: "Waiting",
    });
  });
});

describe("the day to answer by", () => {
  it.each([
    ["2026-12-29", "By 29 December"],
    ["2026-12-22", "By today"],
    ["2026-12-23", "By tomorrow"],
    ["2026-12-20", "Was due 20 December"],
  ])("%s reads %s", (answerBy, words) => {
    expect(plain(dueLabel(answerBy, NOW))).toBe(words);
  });

  it("is India's day, whatever the hour elsewhere", () => {
    expect(dueLabel("2026-12-23", new Date("2026-12-22T19:00:00.000Z"))).toBe("By today");
  });

  it("goes with what a yes does and who else can give it", () => {
    expect(plain(decideNote(APPROVAL, you, NOW))).toBe(
      "Please answer by 29 December. Your yes locks this version. Either you or Kabir can decide.",
    );
    expect(plain(decideNote({ ...SECOND_YES, answers: [] }, you, NOW))).toBe(
      "Please answer by 29 December. You and Kabir both need to say yes.",
    );
    expect(plain(decideNote({ ...SECOND_YES, answerBy: "2026-12-20" }, you, NOW))).toBe(
      "We asked for your answer by 20 December. Kabir said yes. Your yes locks this version.",
    );
  });
});

describe("the tab and the home's card", () => {
  it("counts only what needs the reader's own yes", () => {
    const theirs = { ...LATER, canDecide: false };
    expect(approvalsTitle([APPROVAL, LATER])).toBe("Two things need your yes");
    expect(approvalsTitle([APPROVAL, theirs])).toBe("One thing needs your yes");
    expect(approvalsTitle([theirs])).toBe("Nothing needs your yes");
    expect(approvalsTitle([])).toBe("You’re up to date");
    expect(approvalsTitle([APPROVAL, LATER], true)).toBe("These need your yes");
  });

  it("puts the reader's own before what waits for somebody else", () => {
    const theirs = { ...APPROVAL, canDecide: false };
    expect(yoursFirst([theirs, LATER]).map(({ id }) => id)).toEqual([LATER.id, APPROVAL.id]);
  });

  it("says who else can decide, for one wedding only", () => {
    expect(approvalsLine([APPROVAL], you)).toBe("Either you or Kabir can decide.");
    expect(approvalsLine([SECOND_YES, LATER], you)).toBe(
      "Look at each, then tell us. The soonest comes first.",
    );
    const elsewhere = { ...LATER, wedding: { ...LATER.wedding, id: LATER.id } };
    expect(approvalsLine([APPROVAL, elsewhere], you)).toBe(
      "Look at each, then tell us. The soonest comes first.",
    );
    expect(approvalsLine([{ ...APPROVAL, canDecide: false }], you)).toBe("Kabir can still decide.");
    expect(approvalsLine([], you)).toBe("We’ll tell you when there’s something to decide.");
  });

  it("heads the home's card with the day asked for, and counts what waits behind it", () => {
    const words = stepWords(APPROVAL, 2, NOW);
    expect(plain(words.label)).toBe("Needs your answer by 29 December");
    expect(words.body).toBe("Hotel proposal, version 3, from Ishaan. 2 more wait after it.");
    const late = stepWords({ ...APPROVAL, answerBy: "2026-12-20" }, 0, NOW);
    expect(plain(late.label)).toBe("Your answer was due 20 December");
    expect(late.body).toBe("Hotel proposal, version 3, from Ishaan.");
  });

  it("opens a proposal's own page, and nothing for a kind that has none yet", () => {
    expect(approvalHref(APPROVAL)).toEqual({
      pathname: "/portal/proposals/[id]",
      params: { id: APPROVAL.recordId },
    });
    const contract: ClientApproval = { ...APPROVAL, recordType: "contract" };
    expect(approvalHref(contract)).toBeNull();
    expect(versionLine(contract)).toBe("Contract, version 3, from Ishaan");
  });

  it("opens a menu among the wedding's others (D-380)", () => {
    const opens = { entityType: "menu", entityId: APPROVAL.recordId } as const;
    const menu: ClientApproval = { ...APPROVAL, recordType: "menu_version", opens };
    expect(approvalHref(menu)).toEqual(familyMenuHref(APPROVAL.wedding.id, APPROVAL.recordId));
    expect(versionLine(menu)).toBe("Menu, version 3, from Ishaan");
  });

  it("says how much a line of the budget is for, and opens it on its wedding (D-323)", () => {
    expect(versionLine(FLOWERS_ASK)).toBe("Budget, ₹2,40,000, version 1, from Ishaan");
    expect(plain(decideNote(FLOWERS_ASK, you, NOW))).toContain("Your yes locks this amount.");
    expect(approvalHref(FLOWERS_ASK)).toEqual({
      pathname: "/portal/wedding/budget/[lineId]",
      params: { lineId: LINE_ID, wedding: FLOWERS_ASK.wedding.id },
    });
  });

  it("opens a vendor's price on that vendor's own page (D-333)", () => {
    expect(versionLine(LUMEN_PRICE.approval)).toBe(
      "Vendor proposal, ₹4,50,000, version 1, from Ishaan",
    );
    expect(approvalHref(LUMEN_PRICE.approval)).toEqual({
      pathname: "/portal/wedding/vendors/[optionId]",
      params: { optionId: LUMEN.id, wedding: LUMEN_PRICE.approval.wedding.id },
    });
  });

  it("opens a version of a design on that design's own page (D-337)", () => {
    if (!STAGE.approval) throw new Error("The stage waits for an answer");
    expect(approvalHref(STAGE.approval)).toEqual({
      pathname: "/portal/wedding/designs/[designId]",
      params: { designId: STAGE.id, wedding: STAGE.approval.wedding.id },
    });
  });

  it("opens a version of an invitation on that invitation's own page (D-338)", () => {
    if (!SUITE.approval) throw new Error("The suite waits for an answer");
    expect(approvalHref(SUITE.approval)).toEqual({
      pathname: "/portal/wedding/invitations/[invitationId]",
      params: { invitationId: SUITE.id, wedding: SUITE.approval.wedding.id },
    });
  });
});
