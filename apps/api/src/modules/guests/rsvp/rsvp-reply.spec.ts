import { describe, expect, it } from "vitest";

import { answeredPlaces, answersOf, bothNeeds, isWhole, keptWebReply } from "./rsvp-reply.js";

/* What a reply from a link has to answer, and what is kept of it (AC-10.1, D-365). */

const place = (guestId: string, functionId: string) => ({
  id: `${guestId}-${functionId}`,
  guestId,
  functionId,
  status: "no_response" as const,
});
const person = (id: string, answers: Record<string, boolean>) => ({
  id,
  answers: Object.entries(answers).map(([functionId, isComing]) => ({ functionId, isComing })),
  dietaryPreference: "veg" as const,
  allergiesText: null,
  accessibilityNeeds: null,
});
const brought = (answers: Record<string, boolean>) => ({
  firstName: "Tara",
  lastName: null,
  ageBand: "adult" as const,
  age: null,
  ...person("tara", answers),
});
const PLACES = [place("asha", "haldi"), place("asha", "sangeet"), place("kabir", "sangeet")];
const asha = person("asha", { haldi: true, sangeet: false });
const kabir = person("kabir", { sangeet: true });

describe("a whole reply", () => {
  it("answers every place of the household, and brings people to all it is asked to", () => {
    expect(isWhole({ guests: [asha, kabir], added: [] }, PLACES)).toBe(true);
    const added = [brought({ haldi: false, sangeet: true })];
    expect(isWhole({ guests: [kabir, asha], added }, PLACES)).toBe(true);
  });

  it.each([
    ["leaves somebody out", { guests: [asha], added: [] }],
    ["leaves a function out", { guests: [person("asha", { haldi: true }), kabir], added: [] }],
    [
      "answers for what nobody asked",
      { guests: [asha, person("kabir", { haldi: true })], added: [] },
    ],
    [
      "names somebody of another household",
      { guests: [asha, person("dev", { sangeet: true })], added: [] },
    ],
    ["brings somebody to less", { guests: [asha, kabir], added: [brought({ sangeet: true })] }],
    [
      "brings somebody to another function",
      { guests: [asha, kabir], added: [brought({ sangeet: true, mehendi: true })] },
    ],
  ])("is not one that %s", (_what, reply) => {
    expect(isWhole(reply, PLACES)).toBe(false);
  });

  it("is not one of a household that is asked to nothing", () => {
    expect(isWhole({ guests: [asha], added: [] }, [])).toBe(false);
  });
});

describe("what is kept of a reply", () => {
  it("is ids alone: the answers, the food, whom they brought and who has a need", () => {
    const tara = { ...brought({ haldi: true, sangeet: true }), allergiesText: "Peanuts" };
    const kept = keptWebReply([asha, { ...kabir, dietaryPreference: null }, tara], [tara]);
    expect(kept).toEqual({
      answers: [
        { guestId: "asha", functionId: "haldi", status: "attending" },
        { guestId: "asha", functionId: "sangeet", status: "not_attending" },
        { guestId: "kabir", functionId: "sangeet", status: "attending" },
        { guestId: "tara", functionId: "haldi", status: "attending" },
        { guestId: "tara", functionId: "sangeet", status: "attending" },
      ],
      food: [
        { guestId: "asha", dietaryPreference: "veg" },
        { guestId: "tara", dietaryPreference: "veg" },
      ],
      added: ["tara"],
      needs: ["tara"],
    });
    expect(JSON.stringify(kept)).not.toMatch(/Peanuts|Tara/);
  });

  it("goes into the places the household has", () => {
    const answered = answeredPlaces(PLACES, answersOf([asha, kabir]));
    expect(answered.map(({ id, status }) => [id, status])).toEqual([
      ["asha-haldi", "attending"],
      ["asha-sangeet", "not_attending"],
      ["kabir-sangeet", "attending"],
    ]);
  });
});

describe("a need a guest writes of", () => {
  it.each([
    [null, null, null],
    [null, "Peanuts", "Peanuts"],
    ["Carries an EpiPen", null, "Carries an EpiPen"],
    ["Carries an EpiPen", "Peanuts", "Carries an EpiPen\nPeanuts"],
    ["Carries an EpiPen\nPEANUTS", "peanuts ", "Carries an EpiPen\nPEANUTS"],
    ["Eggplant", "Egg", "Eggplant\nEgg"],
    ["No nut allergy", "nut allergy", "No nut allergy\nnut allergy"],
  ])("keeps what AMPM knew: %j and %j", (known, told, both) => {
    expect(bothNeeds(known, told)).toBe(both);
  });
});
