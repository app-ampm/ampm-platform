import type { GuestRecord } from "../src/common/guest-record.js";
import { GUEST_RECORDS } from "../src/modules/guest-data/guest-records.js";
import { RESTRICTED_STORE, type StorageAdapter } from "../src/storage/storage.types.js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { auditsOf, NOBODY } from "./functions-suite.js";
import { startGuestData, type GuestDataSuite, type KnownHome } from "./guest-data-suite.js";
import { PM, SA } from "./identity-suite.js";

const WORD = "Quillfeather";

/**
 * AC-27.2, D-394: what a guest may ask AMPM about their own details, for the Super Admin alone. Every person in it is
 * invented.
 */
describe("What AMPM holds of a guest (e2e)", () => {
  let data: GuestDataSuite;
  let home: KnownHome;

  beforeAll(async () => {
    data = await startGuestData("E2E-GuestData");
    home = await data.known(WORD);
  });
  afterAll(() => data.close());

  const prisma = () => data.identity.rooming.suite.prisma;
  const headcount = async (id = home.wedding.id) =>
    (await data.identity.rooming.on(SA, "get", id, "/guests/headcount")).body.data;
  const nameOf = (id: string) =>
    prisma().guest.findUniqueOrThrow({
      where: { id },
      select: { firstName: true, erasedAt: true },
    });

  it("is the Super Admin's alone, and nobody's while the guest list is off", async () => {
    const { rsvp, hospitality, guestList } = data.identity.rooming;
    for (const subject of [PM, rsvp.subject, hospitality.subject]) {
      expect((await data.search(WORD, subject)).status, subject).toBe(404);
      expect((await data.held(home.rohan, home.wedding.id, subject)).status, subject).toBe(404);
      expect((await data.erase(home.rohan, home.wedding.id, subject)).status, subject).toBe(404);
    }
    await guestList(false);
    expect((await data.search(WORD)).status).toBe(404);
    expect((await data.erase(home.rohan, home.wedding.id)).status).toBe(404);
    await guestList(true);
  });

  it("finds somebody by a name, a number or an address, and says what erasing them does", async () => {
    const found = await data.found(`rohan ${WORD.toLowerCase()}`);
    expect(found).toEqual([
      {
        ...{ id: home.rohan, name: `Rohan ${WORD}`, reach: "+919820055501", isOnList: true },
        wedding: { id: home.wedding.id, name: expect.any(String) },
        household: { id: home.homeId, name: `The ${WORD}s` },
        ...{ nextContact: `Asha ${WORD}`, householdAfter: "stays" },
      },
    ]);
    const [asha] = await data.found("98200 55502");
    expect(asha).toMatchObject({ id: home.asha, nextContact: null });
    const byMail = await data.found(`${WORD}@example.com`);
    expect(byMail.map(({ id }) => id)).toEqual([home.rohan]);
    expect((await data.search("a")).status).toBe(400);
    expect(await data.found("Nobody Atall")).toEqual([]);
  });

  it("hands over what it holds as a file, and says in the history that it did, with no name", async () => {
    const res = await data.held(home.rohan, home.wedding.id);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.body.data.fileName).toBe("what-ampm-holds.pdf");
    const pdf = Buffer.from(res.body.data.pdf, "base64");
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    const history = await auditsOf(data.identity.rooming.suite, home.rohan);
    expect(history.at(-1)).toMatchObject({
      action: "export",
      afterJson: { file: "guest_data", rowCount: expect.any(Number) },
    });
    expect((await data.held(home.rohan, NOBODY)).status).toBe(404);
    expect((await data.held(NOBODY, home.wedding.id)).status).toBe(404);
  });

  it("tells all it holds, and only names what no file may have in it", async () => {
    const records = data.identity.rooming.suite.app.get<readonly GuestRecord[]>(GUEST_RECORDS);
    const of = { projectId: home.wedding.id, guestId: home.rohan, householdId: home.homeId };
    const held = await Promise.all(records.map((record) => record.held(of)));
    const parts = held.flatMap((one) => one.parts).filter(({ facts }) => facts.length > 0);
    expect(parts.map(({ title }) => title)).toEqual([
      "You",
      "Your household",
      "What you answered",
      "Your household’s link",
      "What you wrote to us",
      "In our sending log",
      "Calls to your household",
      "Where you stay",
      "How you travel",
    ]);
    const facts = parts.flatMap((part) => part.facts);
    expect(facts).toContainEqual({ label: "Phone", value: "+919820055501" });
    expect(facts).toContainEqual({
      label: expect.stringContaining("Haldi"),
      value: expect.stringMatching(/^Coming, told us on /),
    });
    expect(held.flatMap(({ apart = [] }) => [...apart])).toEqual([
      "what you are allergic to",
      "what helps you get about",
      "notes our team keeps on you or your household",
      "what our team noted of our calls",
      "your identity document, which is sealed apart",
    ]);
    const words = JSON.stringify(held);
    // The allergy, the team's note, the last four of the passport, and the other one of the home.
    for (const kept of ["Nuts", "Speak slowly", "A123", "Asha"]) expect(words).not.toContain(kept);
  });

  it("asks who wanted it, and takes no other word", async () => {
    const res = await data.erase(home.rohan, home.wedding.id, SA, {});
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ path: "askedBy", message: "Say who asked for it" }]);
    const note = { askedBy: "guest", note: `${WORD} rang us` };
    expect((await data.erase(home.rohan, home.wedding.id, SA, note)).status).toBe(400);
    expect((await nameOf(home.rohan)).erasedAt).toBeNull();
  });

  it("takes nothing off while the store does not give a document up", async () => {
    const store = data.identity.rooming.suite.app.get<StorageAdapter>(RESTRICTED_STORE);
    const away = vi.spyOn(store, "deleteObject").mockRejectedValue(new Error("the disk is away"));
    expect((await data.erase(home.rohan, home.wedding.id)).status).toBe(500);
    away.mockRestore();
    expect(await nameOf(home.rohan)).toEqual({ firstName: "Rohan", erasedAt: null });
    const beds = { where: { guestId: home.rohan } };
    expect(await prisma().roomAllocationOccupant.count(beds)).toBe(1);
  });

  it("erases one of a home: the numbers stay, and so does all that is of the other", async () => {
    const before = await headcount();
    const files = (await data.identity.files()).restricted.length;
    const res = await data.erase(home.rohan, home.wedding.id);
    expect(res.body.data).toEqual({ guestId: home.rohan, household: "stays" });
    expect(await headcount()).toEqual(before);
    // Both of his documents went, and hers is there.
    expect((await data.identity.files()).restricted).toHaveLength(files - 2);
    expect(
      await prisma().identityDocument.count({ where: { guestId: home.asha, erasedAt: null } }),
    ).toBe(1);

    const whole = await data.identity.rooming.on(
      SA,
      "get",
      home.wedding.id,
      `/households/${home.homeId}`,
    );
    expect(whole.body.data.guests).toMatchObject([{ id: home.asha, isPrimary: true }]);
    const room = { roomAllocationId: home.roomId };
    expect(await prisma().roomAllocationOccupant.findMany({ where: room })).toMatchObject([
      { guestId: home.asha, isPrimaryOccupant: true },
    ]);
    const journey = await prisma().travelSegment.findUniqueOrThrow({
      where: { id: home.journeyId },
      include: { travellers: true },
    });
    expect(journey).toMatchObject({ deletedAt: null, number: "6E 2131" });
    expect(journey.travellers.map(({ guestId }) => guestId)).toEqual([home.asha]);
    expect(await data.tablesWith("9820055501")).toEqual([]);
    expect(await data.tablesWith(`${WORD.toLowerCase()}@example.com`)).toEqual([]);
    expect(await data.tablesWith(`Rohan ${WORD}`)).toEqual([]);
  });

  it("is over once: whoever was erased is found no more, and nothing more is held of them", async () => {
    expect((await data.found(WORD)).map(({ id }) => id)).toEqual([home.asha]);
    expect((await data.held(home.rohan, home.wedding.id)).status).toBe(404);
    expect((await data.erase(home.rohan, home.wedding.id)).status).toBe(404);
    const [event] = (await auditsOf(data.identity.rooming.suite, home.rohan)).slice(-1);
    expect(event).toMatchObject({
      action: "delete",
      projectId: home.wedding.id,
      afterJson: {
        ...{ erased: true, askedBy: "guest", household: "stays" },
        inBackupsUntil: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/u),
      },
    });
  });

  it("goes with the last of a home, and leaves the word in no table", async () => {
    const before = await headcount();
    expect((await data.found(WORD))[0]).toMatchObject({
      householdAfter: "erased",
      nextContact: null,
    });
    // A wedding that is over is no obstacle.
    const { id } = home.wedding;
    await prisma().weddingProject.update({ where: { id }, data: { status: "closed" } });
    const res = await data.erase(home.asha, id, SA, { askedBy: "family" });
    expect(res.body.data).toEqual({ guestId: home.asha, household: "erased" });
    expect(await headcount()).toEqual(before);
    expect(await data.tablesWith(WORD)).toEqual([]);
    expect(await data.tablesWith("98200555")).toEqual([]);
    expect(
      await prisma().rsvpToken.count({ where: { familyGroupId: home.homeId, revokedAt: null } }),
    ).toBe(0);
    expect(
      await prisma().travelSegment.count({
        where: { familyGroupId: home.homeId, deletedAt: null },
      }),
    ).toBe(0);
    const [reply] = await prisma().rsvpResponse.findMany({ where: { familyGroupId: home.homeId } });
    expect(reply?.payload).toEqual({ answers: [], needs: [] });
  });

  it("goes on counting whoever was taken off the list for nothing, erased or not", async () => {
    const { rooming } = data.identity;
    const wedding = await rooming.hosted("Taken off", 0);
    const { id: homeId, guestIds } = await rooming.coming(wedding, "The Mirzas", ["Ali", "Sara"]);
    const [ali = "", sara = ""] = guestIds;
    const off = await rooming.on(rooming.rsvp.subject, "delete", wedding.id, `/guests/${sara}`);
    expect(off.status).toBe(200);
    const [found] = await data.found("Sara Mirza");
    expect(found).toMatchObject({ isOnList: false, householdAfter: "stays", nextContact: null });
    const before = await headcount(wedding.id);
    expect((await data.erase(sara, wedding.id)).status).toBe(200);
    expect(await headcount(wedding.id)).toEqual(before);

    // The last who was on the list goes, and somebody who was taken off before is still held: the home leaves the list.
    const third = await prisma().guest.create({
      data: {
        ...{
          projectId: wedding.id,
          familyGroupId: homeId,
          firstName: "Omar",
          source: "ampm_entry",
        },
        ...{ status: "removed", deletedAt: new Date() },
      },
    });
    const res = await data.erase(ali, wedding.id);
    expect(res.body.data.household).toBe("taken_off");
    expect(await headcount(wedding.id)).toEqual(before);
    const left = await prisma().familyGroup.findUniqueOrThrow({ where: { id: homeId } });
    expect(left).toMatchObject({ name: "The Mirzas", deletedAt: expect.any(Date), erasedAt: null });
    expect(await nameOf(third.id)).toEqual({ firstName: "Omar", erasedAt: null });
  });
});
