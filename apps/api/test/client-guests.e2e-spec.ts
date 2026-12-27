import type {
  ClientGuests,
  ClientHouseholdDetail,
  ClientHouseholdPage,
  Household,
} from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NOBODY } from "./functions-suite.js";
import { startGuests, type GuestsSuite } from "./guests-suite.js";
import type { Login } from "./weddings-suite.js";

/** What a family reads of its own guests (CP-31 to CP-33, D-377): once AMPM shows it, how many come and who. */
describe("A wedding's guests, as its family reads them (e2e)", () => {
  let guests: GuestsSuite;
  let riya: Login;
  let projectId: string;
  let haldi: string;
  let sangeet: string;
  let kapoor: Household;
  const rsvp = () => guests.rsvp.subject;
  const read = (subject: string, path = "", wedding = projectId) =>
    guests.suite.call(subject, "get", `/projects/weddings/${wedding}/guests${path}`);
  const numbers = async () => (await read(riya.subject)).body.data as ClientGuests;
  const households = async (query = "") =>
    (await read(riya.subject, `/households${query}`)).body.data as ClientHouseholdPage;
  const show = (isShown: boolean, subject?: string) =>
    guests.showFamily(projectId, isShown, subject);
  const says = async (
    home: Household,
    answers: readonly (readonly [number, string, string])[],
  ): Promise<void> => {
    const told = answers.map(([at, functionId, status]) => ({
      guestId: home.guests[at]?.id,
      functionId,
      status,
    }));
    const body = { channel: "phone", answers: told };
    const res = await guests.on(rsvp(), "post", projectId, `/households/${home.id}/replies`, body);
    expect(res.status).toBe(201);
  };

  beforeAll(async () => {
    guests = await startGuests("E2E-FamilyGuests");
    projectId = await guests.guestWedding("Shown");
    riya = await guests.suite.family("riya", projectId);
    haldi = (await guests.add(projectId, { name: "Haldi" })).id;
    sangeet = (await guests.add(projectId, { name: "Sangeet" })).id;
    kapoor = await guests.household(projectId, {
      name: "Kapoor family",
      guests: [
        {
          firstName: "Meera",
          lastName: "Kapoor",
          phone: "+919820011228",
          dietaryPreference: "jain",
          functionIds: [haldi, sangeet],
        },
        { firstName: "Dev", dietaryPreference: "non_veg", functionIds: [sangeet] },
        { firstName: "Tara", ageBand: "child", age: 6, functionIds: [sangeet] },
      ],
    });
    const iyer = await guests.household(projectId, {
      name: "Iyer family",
      side: "groom",
      guests: [
        { firstName: "Anand", dietaryPreference: "veg", functionIds: [sangeet] },
        { firstName: "Not asked" },
      ],
    });
    const sen = await guests.household(projectId, {
      name: "Sen family",
      side: "other",
      guests: [{ firstName: "Bina", functionIds: [sangeet] }],
    });
    await guests.household(projectId, { name: "Asked to nothing", guests: [{ firstName: "Om" }] });
    await says(kapoor, [
      [0, haldi, "not_attending"],
      [0, sangeet, "attending"],
      [1, sangeet, "attending"],
      [2, sangeet, "attending"],
    ]);
    await says(iyer, [[0, sangeet, "tentative"]]);
    await says(sen, [[0, sangeet, "not_attending"]]);
  });
  afterAll(() => guests.suite.close());

  it("is nothing until AMPM shows it, and nothing again once it doesn't", async () => {
    expect(await numbers()).toEqual({ numbers: null });
    expect((await read(riya.subject, "/households")).status).toBe(404);
    expect((await read(riya.subject, `/households/${kapoor.id}`)).status).toBe(404);
    await show(true);
    expect((await numbers()).numbers).not.toBeNull();
    await show(false);
    expect(await numbers()).toEqual({ numbers: null });
    await show(true);
  });

  it("counts each person once, and says of each function who comes and what they eat", async () => {
    const { numbers: now } = await numbers();
    expect(now).toMatchObject({
      people: { invited: 5, coming: 3, notComing: 1, waiting: 1 },
      sides: { bride: 3, groom: 0, others: 0 },
      children: 1,
      households: 3,
    });
    expect(now?.functions.map(({ kind: _kind, date: _date, startTime: _at, ...fn }) => fn)).toEqual(
      [
        { id: haldi, name: "Haldi", coming: 0, veg: 0, nonVeg: 0, children: 0 },
        { id: sangeet, name: "Sangeet", coming: 3, veg: 1, nonVeg: 1, children: 1 },
      ],
    );
  });

  it("lists the households by name with where each stands, and those with a word in it", async () => {
    const { items, nextCursor } = await households();
    expect(items.map(({ id: _id, ...home }) => home)).toEqual([
      { name: "Iyer family", side: "groom", people: 1, reply: "waiting" },
      { name: "Kapoor family", side: "bride", people: 3, reply: "coming" },
      { name: "Sen family", side: "other", people: 1, reply: "not_coming" },
    ]);
    expect(nextCursor).toBeNull();
    const names = async (query: string) => (await households(query)).items.map(({ name }) => name);
    expect(await names("?reply=waiting")).toEqual(["Iyer family"]);
    expect(await names("?search=meera%20KAP")).toEqual(["Kapoor family"]);
    expect(await names("?search=%25")).toEqual([]);
    const first = await households("?limit=2");
    expect(first.items).toHaveLength(2);
    expect(await names(`?limit=2&cursor=${first.nextCursor}`)).toEqual(["Sen family"]);
  });

  it("opens one household: who is asked to what, and what they said", async () => {
    const res = await read(riya.subject, `/households/${kapoor.id}`);
    const detail = res.body.data as ClientHouseholdDetail;
    expect(detail).toMatchObject({ id: kapoor.id, name: "Kapoor family", reply: "coming" });
    expect(
      detail.guests.map(({ name, answers }) => [
        name,
        answers.map((answer) => [answer.name, answer.reply]),
      ]),
    ).toEqual([
      [
        "Meera Kapoor",
        [
          ["Haldi", "not_coming"],
          ["Sangeet", "coming"],
        ],
      ],
      ["Dev", [["Sangeet", "coming"]]],
      ["Tara", [["Sangeet", "coming"]]],
    ]);
  });

  it("holds no number, food, allergy, note or age of anybody, on any of its pages", async () => {
    const [meera] = kapoor.guests;
    const needs = { allergiesText: "Peanuts", accessibilityNeeds: "A wheelchair" };
    await guests.suite.prisma.guest.update({
      where: { id: meera?.id ?? "" },
      data: { ...needs, internalNotes: "Rang twice", specialRequests: "Near the door" },
    });
    await guests.suite.prisma.familyGroup.update({
      where: { id: kapoor.id },
      data: { internalNotes: "Old friends", tier: "VIP" },
    });
    const pages = await Promise.all([
      read(riya.subject),
      read(riya.subject, "/households"),
      read(riya.subject, `/households/${kapoor.id}`),
    ]);
    const all = JSON.stringify(pages.map(({ body }) => body.data));
    const kept = [
      "98200",
      "jain",
      "non_veg",
      "Peanuts",
      "wheelchair",
      "Rang",
      "door",
      "Old",
      "VIP",
    ];
    expect(kept.filter((word) => all.includes(word))).toEqual([]);
    expect(all).not.toMatch(/"(age|ageBand|phone|email|tier|dietaryPreference)"/);
  });

  it("is the family's alone, of its own wedding, and only to read", async () => {
    const other = await guests.guestWedding("Another");
    const stranger = await guests.suite.family("stranger", other);
    for (const subject of [stranger.subject, "local:client", "local:demo", rsvp(), "local:admin"]) {
      expect((await read(subject)).status, subject).toBe(404);
      expect((await read(subject, "/households")).status, subject).toBe(404);
      expect((await read(subject, `/households/${kapoor.id}`)).status, subject).toBe(404);
    }
    expect((await read(riya.subject, "", other)).status).toBe(404);
    expect((await read(riya.subject, `/households/${NOBODY}`)).status).toBe(404);
    for (const method of ["post", "put", "patch", "delete"] as const) {
      const path = `/projects/weddings/${projectId}/guests/households/${kapoor.id}`;
      expect((await guests.suite.call(riya.subject, method, path, {})).status).toBe(404);
    }
  });

  it("is not there while guests are switched off", async () => {
    await guests.guestList(false);
    expect((await read(riya.subject)).status).toBe(404);
    expect((await read(riya.subject, "/households")).status).toBe(404);
    await guests.guestList(true);
  });

  it("AC-11.1, AC-11.5: has three fewer coming as soon as a family of three can't", async () => {
    const at = async () => {
      const { numbers: now } = await numbers();
      return { coming: now?.people.coming, sangeet: now?.functions.at(-1)?.coming };
    };
    expect(await at()).toEqual({ coming: 3, sangeet: 3 });
    await says(
      kapoor,
      [0, 1, 2].map((guest) => [guest, sangeet, "not_attending"] as const),
    );
    expect(await at()).toEqual({ coming: 0, sangeet: 0 });
  });
});
