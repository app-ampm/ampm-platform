import { SHARED_PROPOSAL } from "./consultancy.fixtures";
import {
  commentMeta,
  currentVersion,
  endedLine,
  isExpiredForDecision,
  isThreadOpen,
  spokenAuthor,
} from "./proposal.format";

const NOW = new Date("2027-02-01T09:00:00.000Z");
const comment = (side: "client" | "ampm", name: string | null) => ({
  id: "c1",
  body: "Hello",
  author: { name, side },
  createdAt: "2027-02-01T09:00:00.000Z",
});

describe("proposal.format (CP-10)", () => {
  it("ends an offer at midnight in India, as the API does (D-282)", () => {
    const offer = { status: "shared", validUntil: "2027-01-31" } as const;
    expect(isExpiredForDecision(offer, new Date("2027-01-31T18:29:59.000Z"))).toBe(false);
    expect(isExpiredForDecision(offer, new Date("2027-01-31T18:30:00.000Z"))).toBe(true);
  });

  it("says a finished offer's price is no longer held, and nothing while it stands", () => {
    expect(endedLine({ status: "shared", validUntil: "2027-01-31" }, NOW)).toBe(
      "The hotel held its price until 31 January. We can ask for a new one.",
    );
    expect(endedLine({ status: "shared", validUntil: "2027-02-01" }, NOW)).toBeNull();
    expect(endedLine({ status: "shared", validUntil: null }, NOW)).toBeNull();
  });

  it("expires a shared version once its validity day has passed, never a decided one", () => {
    expect(isExpiredForDecision({ status: "shared", validUntil: "2027-01-31" }, NOW)).toBe(true);
    expect(isExpiredForDecision({ status: "shared", validUntil: "2027-02-01" }, NOW)).toBe(false);
    expect(isExpiredForDecision({ status: "shared", validUntil: null }, NOW)).toBe(false);
    expect(isExpiredForDecision({ status: "accepted", validUntil: "2020-01-01" }, NOW)).toBe(false);
  });

  it("keeps a thread open while the client may still act on the version", () => {
    expect(isThreadOpen("shared")).toBe(true);
    expect(isThreadOpen("revision_requested")).toBe(true);
    expect(isThreadOpen("accepted")).toBe(false);
    expect(isThreadOpen("superseded")).toBe(false);
  });

  it("finds the version that replaced a superseded one", () => {
    const old = { ...SHARED_PROPOSAL, status: "superseded" as const, versionNumber: 1 };
    const newer = { ...SHARED_PROPOSAL, id: "v3", versionNumber: 3 };
    expect(currentVersion(old, [old, SHARED_PROPOSAL, newer])?.id).toBe("v3");
    expect(currentVersion(SHARED_PROPOSAL, [old, SHARED_PROPOSAL])).toBeUndefined();
  });

  it("names who wrote a comment, marking AMPM's side", () => {
    expect(commentMeta(comment("ampm", "Meera Shah"))).toMatch(
      /^Meera from AMPM, 1 February 2027, \d\d:\d\d$/,
    );
    expect(commentMeta(comment("ampm", null))).toMatch(/^AMPM, \d/);
    expect(commentMeta(comment("client", "Rhea Kapoor"))).toMatch(/^Rhea, /);
    expect(spokenAuthor(comment("client", "Rhea"), "client")).toBe("You said");
    expect(spokenAuthor(comment("ampm", "Meera"), "client")).toBe("Meera said");
  });
});
