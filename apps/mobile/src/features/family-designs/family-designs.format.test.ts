import { KABIR, YOU } from "../approvals/approvals.fixtures";
import {
  cardChip,
  cardLine,
  versionLabel,
  versionLine,
} from "../shown-versions/shown-version.format";
import {
  answeredDesign,
  COLOURS,
  EVERY_DESIGN,
  listedDesign,
  MANDAP,
  STAGE,
} from "./family-designs.fixtures";
import { designSpoken, designsHeadline } from "./family-designs.format";

/* What a family reads about what is designed for them (CP-28, D-337). */

const NOW = new Date("2026-12-22T06:30:00.000Z");
const [NEWEST, BEFORE] = STAGE.versions;
if (!NEWEST || !BEFORE) throw new Error("The stage has two versions");
const SAID_NO = answeredDesign(STAGE, "rejected");

describe("the words over the designs", () => {
  it("count what is theirs to decide, what is being changed and what is settled", () => {
    expect(designsHeadline(EVERY_DESIGN)).toBe("One to decide, one being changed and one settled");
    expect(designsHeadline([STAGE, STAGE])).toBe("Two to decide");
    expect(designsHeadline([])).toBe("Your designs");
  });
});

describe("a card", () => {
  it("says the day to answer by while it waits, and where it stands after", () => {
    expect(cardChip(listedDesign(STAGE), NOW).label).toMatch(/^By 29.December$/);
    expect(cardChip(listedDesign(MANDAP), NOW).label).toBe("Being changed");
    expect(cardChip(listedDesign(COLOURS), NOW).label).toBe("Settled");
    expect(cardChip(listedDesign(SAID_NO), NOW).label).toBe("You said no");
  });

  it("says what it shows, and then what they last said of it", () => {
    const line = (design: typeof STAGE) => cardLine(listedDesign(design), YOU.id, NOW);
    expect(line(STAGE)).toBe("The canopy is ivory now.");
    expect(line(COLOURS)).toBe("Marigold and rose.");
    expect(line(MANDAP)).toBe("“Could it be lower?”");
    expect(line(SAID_NO)).toMatch(/^Kabir said no on 21.December$/);
  });

  it("is read out once, in one go", () => {
    expect(designSpoken(listedDesign(MANDAP), YOU.id, NOW)).toBe(
      "Mandap, Version 1, Décor drawing, for Sangeet, Being changed, “Could it be lower?”",
    );
  });
});

describe("a version", () => {
  it("is named with whether it is the newest", () => {
    expect(versionLabel(NEWEST, true)).toBe("Version 3, now");
    expect(versionLabel(BEFORE, false)).toBe("Version 2");
  });

  it("says when they were shown it, and who answered", () => {
    expect(versionLine(NEWEST, YOU.id, NOW)).toMatch(/^Shared 20.December$/);
    expect(versionLine(BEFORE, YOU.id, NOW)).toMatch(/^Kabir answered on 12.December$/);
    expect(versionLine(BEFORE, KABIR.id, NOW)).toMatch(/^You answered on 12.December$/);
    const replaced = { ...BEFORE, answer: null };
    expect(versionLine(replaced, YOU.id, NOW)).toMatch(/^Shared 10.December, then replaced$/);
  });
});
