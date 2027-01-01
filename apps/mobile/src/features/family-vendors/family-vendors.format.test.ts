import type { ClientVendorOption, ClientVendorProposal } from "@ampm/core";

import { KABIR, YOU } from "../approvals/approvals.fixtures";
import {
  answeredBy,
  FOR_SANGEET,
  LUMEN,
  LUMEN_PRICE,
  MARIGOLD,
  MARIGOLD_PRICE,
  OLD_LENS,
  PHOTOGRAPHY,
  settledPrice,
  SLOW_LIGHT,
} from "./family-vendors.fixtures";
import {
  answerLine,
  chooseQuestion,
  chooseTitle,
  forLine,
  noPriceLine,
  placeLine,
  priceStory,
  standingChip,
  vendorPitch,
  vendorsHeadline,
  whoQuestion,
  workName,
  workWords,
} from "./family-vendors.format";
import { familyWorks, offersOf } from "./family-works";

/* What a family reads about the vendors AMPM sent them (CP-26, CP-27, D-333). */

const NOW = new Date("2026-12-22T06:30:00.000Z");
const plain = (text: string | null) => text?.replaceAll("\u00A0", " ") ?? null;
const worksOf = (
  options: readonly ClientVendorOption[],
  prices: readonly ClientVendorProposal[] = [LUMEN_PRICE, MARIGOLD_PRICE],
) => familyWorks(offersOf(options, prices));
const offerOf = (option: ClientVendorOption, ...versions: readonly ClientVendorProposal[]) => ({
  option,
  versions,
});
const wordsOf = (
  options: readonly ClientVendorOption[],
  prices?: readonly ClientVendorProposal[],
) => {
  const [work] = worksOf(options, prices);
  if (!work) throw new Error("no work");
  const { line, chip } = workWords(work, NOW);
  return [plain(line), plain(chip.label)];
};

describe("the question over a kind of work", () => {
  it.each([
    ["Photography", "Who takes the photos?"],
    ["Videography", "Who films it?"],
    ["Catering", "Who cooks?"],
    ["Décor", "Who does the décor?"],
    ["Decor and flowers", "Who does the décor?"],
    ["Sound and light", "Who does the sound and light?"],
    ["Artists", "Who performs?"],
    ["Mehendi artist", "Who does the henna?"],
    ["Make-up artist", "Who does the make-up?"],
    ["Transport", "Who drives?"],
    ["Fireworks", "Who does the fireworks?"],
    ["Other", "Who does this?"],
  ])("asks about %s in its own words", (name, question) => {
    expect(whoQuestion({ category: { ...PHOTOGRAPHY, name } })).toBe(question);
  });

  it("is a title where they stand side by side", () => {
    expect(chooseTitle({ category: PHOTOGRAPHY })).toBe("Choose who takes the photos");
  });

  it("names the function where the same work is wanted at more than one", () => {
    const works = worksOf([MARIGOLD, { ...MARIGOLD, id: LUMEN.id, function: null }, LUMEN]);
    expect(works.map((work) => workName(work, works)).sort()).toEqual([
      "Décor",
      "Décor, Sangeet",
      "Photography",
    ]);
  });

  it("says which day it is for", () => {
    expect(plain(forLine({ function: FOR_SANGEET }, NOW))).toBe("For Sangeet, 13 February");
    expect(forLine({ function: null }, NOW)).toBe("For the whole wedding");
  });
});

describe("vendorsHeadline", () => {
  it("counts what is settled and what is left", () => {
    expect(vendorsHeadline(worksOf([LUMEN, MARIGOLD]))).toBe("One settled, one to choose");
    expect(vendorsHeadline(worksOf([MARIGOLD]))).toBe("One settled");
    expect(vendorsHeadline(worksOf([answeredBy(LUMEN, "selected")]))).toBe("One price to agree");
    expect(vendorsHeadline(worksOf([answeredBy(LUMEN, "declined")]))).toBe("We’re looking again");
    expect(vendorsHeadline([])).toBe("Your vendors");
  });

  it("names all three where there are all three", () => {
    const chosen = { ...answeredBy(OLD_LENS, "selected"), function: FOR_SANGEET };
    const price = { ...LUMEN_PRICE, optionId: OLD_LENS.id };
    expect(vendorsHeadline(worksOf([LUMEN, MARIGOLD, chosen], [price, MARIGOLD_PRICE]))).toBe(
      "One settled, one to choose and one price to agree",
    );
  });
});

describe("where a kind of work stands", () => {
  it("says how many there are, from what to what, and by when", () => {
    const amount = { ...LUMEN_PRICE.amount, minor: 61_000_000 };
    const dearer = { ...LUMEN_PRICE, optionId: OLD_LENS.id, amount };
    expect(wordsOf([LUMEN, SLOW_LIGHT, OLD_LENS], [LUMEN_PRICE, dearer])).toEqual([
      "Three to choose from, ₹4.5–6.1 L",
      "Choose by 29 December",
    ]);
    expect(wordsOf([SLOW_LIGHT], [])).toEqual(["One to look at", "Choose"]);
  });

  it("says only that it is to choose once the day is behind them", () => {
    const approval = { ...LUMEN_PRICE.approval, answerBy: "2026-12-20" };
    expect(wordsOf([LUMEN], [{ ...LUMEN_PRICE, approval }])[1]).toBe("Choose");
  });

  it("names whom they chose, and whether the price still waits", () => {
    const chosen = answeredBy(LUMEN, "selected");
    expect(wordsOf([chosen])).toEqual(["Lumen and Lace", "Agree the price"]);
    expect(wordsOf([chosen], [])).toEqual(["Lumen and Lace", "We’re booking them"]);
    expect(wordsOf([{ ...chosen, standing: "booked" }], [])).toEqual(["Lumen and Lace", "Booked"]);
  });

  it("says AMPM looks again once they said no to everybody", () => {
    expect(wordsOf([answeredBy(LUMEN, "declined")])).toEqual([
      "You said no to those we sent",
      "We’re looking again",
    ]);
  });
});

describe("one vendor", () => {
  it.each([
    [LUMEN, "Yours to choose"],
    [answeredBy(LUMEN, "shortlisted"), "On your shortlist"],
    [answeredBy(LUMEN, "selected"), "We’re booking them"],
    [{ ...LUMEN, standing: "booked" } as const, "Booked"],
    [answeredBy(LUMEN, "declined"), "You said no"],
    [{ ...LUMEN, standing: "withdrawn" } as const, "Not offered any more"],
  ])("has a chip for where it stands", (option, label) => {
    expect(standingChip(option).label).toBe(label);
  });

  it("says who answered and when, and that AMPM wrote it down", () => {
    expect(plain(answerLine(MARIGOLD, YOU.id, NOW))).toBe("Kabir chose them on 21 December.");
    expect(plain(answerLine(MARIGOLD, KABIR.id, NOW))).toBe("You chose them on 21 December.");
    const shortlisted = answeredBy(LUMEN, "shortlisted");
    expect(plain(answerLine(shortlisted, YOU.id, NOW))).toBe(
      "You put them on your shortlist on 21 December.",
    );
    const answer = shortlisted.answer && { ...shortlisted.answer, recordedByAmpm: true };
    expect(answerLine({ answer }, YOU.id, NOW)).toMatch(/AMPM wrote it down\.$/);
  });

  it("says nothing of an answer that decides nothing", () => {
    expect(answerLine(LUMEN, YOU.id, NOW)).toBeNull();
    expect(answerLine(answeredBy(LUMEN, "interested"), YOU.id, NOW)).toBeNull();
  });

  it("says where they are and how far they go, as far as AMPM wrote it", () => {
    expect(placeLine(LUMEN.vendor)).toBe("From Jaipur. They cover: Rajasthan.");
    expect(placeLine({ ...LUMEN.vendor, baseCity: null })).toBe("They cover: Rajasthan.");
    expect(placeLine({ ...LUMEN.vendor, serviceArea: null })).toBe("From Jaipur.");
    expect(placeLine({ ...LUMEN.vendor, baseCity: null, serviceArea: null })).toBeNull();
  });

  it("is told by AMPM's words for them, or by what they would do", () => {
    expect(vendorPitch(LUMEN)).toBe("Quiet photographs in daylight.");
    expect(vendorPitch(SLOW_LIGHT)).toBe("Portraits of both families.");
  });
});

describe("what became of a price", () => {
  it.each([
    [settledPrice(LUMEN_PRICE, "accepted"), "Agreed on 21 December."],
    [settledPrice(LUMEN_PRICE, "declined"), "You said no to it on 21 December."],
    [settledPrice(LUMEN_PRICE, "changes_asked"), "You asked for changes on 21 December."],
    [{ ...LUMEN_PRICE, standing: "replaced" } as const, "A newer price took its place."],
    [{ ...LUMEN_PRICE, standing: "withdrawn" } as const, "AMPM took it back."],
    [LUMEN_PRICE, "Shared on 20 December."],
  ])("is said in a line", (price, line) => {
    expect(plain(priceStory(price, NOW))).toBe(line);
  });

  it("is what comes next while no price stands", () => {
    expect(noPriceLine(offerOf(SLOW_LIGHT))).toBe("We’ll ask you about the price once we have it.");
    expect(noPriceLine(offerOf(answeredBy(LUMEN, "selected")))).toBe(
      "We’ll come back to you with the price.",
    );
    expect(noPriceLine(offerOf(LUMEN, settledPrice(LUMEN_PRICE, "changes_asked")))).toBe(
      "We’re working on a new price for you.",
    );
  });
});

describe("the question before a yes", () => {
  const LAST = "You can’t change your answer here afterwards.";

  it("settles the vendor at its price", () => {
    expect(chooseQuestion(offerOf(LUMEN, LUMEN_PRICE), null)).toEqual({
      title: "Choose Lumen and Lace?",
      confirmLabel: "Yes, choose them",
      description: `That settles Lumen and Lace at ₹4,50,000, and we book them. ${LAST}`,
    });
  });

  it("says which function, where they are for one: another may be settled already", () => {
    const open = { ...MARIGOLD, standing: "open", answer: null } as const;
    expect(chooseQuestion(offerOf(open), null).title).toBe(
      `Choose ${MARIGOLD.vendor.name} for Sangeet?`,
    );
  });

  it("says the price comes after where there is none", () => {
    expect(chooseQuestion(offerOf(SLOW_LIGHT), null).description).toBe(
      `We’ll ask you about the price next. ${LAST}`,
    );
  });

  it("names whose yes is still needed", () => {
    expect(chooseQuestion(offerOf(LUMEN, LUMEN_PRICE), "Kabir").description).toBe(
      `It’s agreed at ₹4,50,000 once Kabir says yes too. ${LAST}`,
    );
  });

  it("asks about the price alone of one they chose before", () => {
    expect(chooseQuestion(offerOf(answeredBy(LUMEN, "selected"), LUMEN_PRICE), null)).toEqual({
      title: "Say yes to ₹4,50,000?",
      confirmLabel: "Yes, agree it",
      description: `That settles Lumen and Lace and we book them. ${LAST}`,
    });
  });
});
