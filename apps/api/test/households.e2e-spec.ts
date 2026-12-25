import type { Guest, Household } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, messageOf, NOBODY } from "./functions-suite.js";
import { startGuests, type GuestsSuite } from "./guests-suite.js";
import type { Login } from "./weddings-suite.js";

/**
 * A wedding's households and the people in them (TW-51, phase 3 slice 1a, D-354): who writes them, that each always has
 * one main contact, and what the history says.
 */
describe("Households (e2e)", () => {
  let guests: GuestsSuite;
  let host: Login;
  let projectId: string;
  const on: GuestsSuite["on"] = (...request) => guests.on(...request);
  const rsvp = () => guests.rsvp.subject;

  beforeAll(async () => {
    guests = await startGuests("E2E-Households");
    host = await guests.suite.staff("host", "hospitality");
    projectId = await guests.guestWedding("Homes", host);
  });
  afterAll(() => guests.suite.close());

  const read = async (id: string, subject = rsvp()): Promise<Household> => {
    const res = await on(subject, "get", projectId, `/households/${id}`);
    expect(res.status).toBe(200);
    return res.body.data as Household;
  };
  const names = ({ guests: people }: Household) => people.map(({ firstName }) => firstName);
  const guestOf = (home: Household, firstName: string): Guest => {
    const found = home.guests.find((one) => one.firstName === firstName);
    if (!found) throw new Error(`${firstName} is not in ${home.name}`);
    return found;
  };

  describe("one household", () => {
    it("is written with its people, the first of them its main contact", async () => {
      const home = await guests.household(projectId, {
        name: " Kapoor family ",
        tier: "VIP",
        language: "hi",
        maxAdditionalGuests: 2,
        guests: [
          { firstName: "Rohan", lastName: "Kapoor", phone: "98200 11223", email: "R@Example.com" },
          { firstName: "Meera", dietaryPreference: "veg" },
          { firstName: "Aarush", ageBand: "child", age: 8 },
        ],
      });
      expect(home).toMatchObject({
        projectId,
        name: "Kapoor family",
        side: "bride",
        tier: "VIP",
        language: "hi",
        maxAdditionalGuests: 2,
        invitedBy: null,
        source: "ampm_entry",
      });
      expect(names(home)).toEqual(["Rohan", "Meera", "Aarush"]);
      expect(home.guests.map(({ isPrimary }) => isPrimary)).toEqual([true, false, false]);
      expect(home.guests[0]).toMatchObject({
        phone: "+919820011223",
        email: "r@example.com",
        ageBand: "adult",
        status: "draft",
        invitedTo: [],
      });
      expect(home.guests[2]).toMatchObject({ ageBand: "child", age: 8 });
      expect(await read(home.id)).toEqual(home);
    });

    it("starts in English, with nobody to add, and needs a name, a side and one guest", async () => {
      const home = await guests.household(projectId);
      expect(home).toMatchObject({ language: "en", maxAdditionalGuests: 0, tier: null });
      const empty = await on(rsvp(), "post", projectId, "/households", { guests: [] });
      expect(Object.keys(faultsOf(empty)).sort()).toEqual(["guests", "name", "side"]);
    });

    it("is in one of AMPM's groups, and asked for by one of the wedding's own family", async () => {
      const { prisma, accountId, otherAccountId } = guests.suite;
      const contact = (account: string, name: string) =>
        prisma.accountContact.create({
          data: { accountId: account, name, relation: "mother" },
          select: { id: true, name: true },
        });
      const mother = await contact(accountId, "E2E Sunita");
      const stranger = await contact(otherAccountId, "E2E Nobody's");
      const offered = await on(rsvp(), "get", projectId, "/households/options");
      expect(offered.body.data.tiers).toEqual(["VIP", "Family", "Friends"]);
      expect(offered.body.data.invitedBy).toContainEqual(mother);
      expect(offered.body.data.invitedBy).not.toContainEqual(stranger);

      const home = await guests.household(projectId, { invitedByContactId: mother.id });
      expect(home.invitedBy).toEqual(mother);
      const wrong = { tier: "Platinum", invitedByContactId: stranger.id };
      const refused = await on(rsvp(), "patch", projectId, `/households/${home.id}`, wrong);
      expect(faultsOf(refused)).toEqual({
        tier: "Choose one of the groups",
        invitedByContactId: "Choose one of the family",
      });
      expect((await read(home.id)).invitedBy).toEqual(mother);
    });

    it("says yes to messages on WhatsApp, or takes it back, and the history says so (U-10)", async () => {
      const home = await guests.household(projectId);
      expect(home.takesWhatsapp).toBe(false);
      const { familyGroup, auditEvent } = guests.suite.prisma;
      const edit = async (takesWhatsapp: boolean) => {
        const path = `/households/${home.id}`;
        const res = await on(rsvp(), "patch", projectId, path, { takesWhatsapp });
        expect(res.body.data).toMatchObject({ takesWhatsapp });
        const where = { id: home.id };
        return (await familyGroup.findUniqueOrThrow({ where })).whatsappOptInAt;
      };
      const said = await edit(true);
      expect(said).toEqual(expect.any(Date));
      expect(await edit(true)).toEqual(said);
      expect(await edit(false)).toBeNull();
      const events = await auditEvent.findMany({ where: { entityId: home.id, action: "update" } });
      expect(events.map(({ afterJson }) => afterJson)).toEqual([
        { changedFields: ["takesWhatsapp"] },
        { changedFields: ["takesWhatsapp"] },
      ]);
    });

    it("keeps a group AMPM has since dropped, until it is changed", async () => {
      const home = await guests.household(projectId, { tier: "Friends" });
      const where = { id: home.id };
      const { familyGroup } = guests.suite.prisma;
      await familyGroup.update({ where, data: { tier: "Colleagues" } });
      const edit = (body: object) => on(rsvp(), "patch", projectId, `/households/${home.id}`, body);
      const kept = await edit({ name: "Sens", tier: "Colleagues" });
      expect(kept.body.data).toMatchObject({ name: "Sens", tier: "Colleagues" });
      expect((await edit({ tier: "Family" })).body.data).toMatchObject({ tier: "Family" });
      expect((await edit({ tier: "Colleagues" })).status).toBe(400);
    });

    it("is taken off with everyone in it, and their rows are kept", async () => {
      const home = await guests.household(projectId, {
        guests: [{ firstName: "Uma" }, { firstName: "Veer" }],
      });
      const path = `/households/${home.id}`;
      const gone = await on(rsvp(), "delete", projectId, path);
      expect(gone.body.data).toEqual({ id: home.id, removed: true });
      for (const method of ["get", "delete"] as const) {
        expect((await on(rsvp(), method, projectId, path)).status).toBe(404);
      }
      const rows = await guests.suite.prisma.guest.findMany({
        where: { familyGroupId: home.id },
        select: { status: true, deletedAt: true },
      });
      expect(rows).toEqual([0, 1].map(() => ({ status: "removed", deletedAt: expect.any(Date) })));
    });
  });

  describe("its people", () => {
    it("come and go one by one, and there is always one main contact", async () => {
      const home = await guests.household(projectId, { guests: [{ firstName: "Uma" }] });
      const uma = guestOf(home, "Uma");
      const remove = (id: string) => on(rsvp(), "delete", projectId, `/guests/${id}`);
      expect(messageOf(await remove(uma.id))).toMatch(/only one in the household/);

      const path = `/households/${home.id}/guests`;
      const added = await on(rsvp(), "post", projectId, path, { firstName: "Veer" });
      expect(added.status).toBe(201);
      expect(names(added.body.data)).toEqual(["Uma", "Veer"]);
      const veer = guestOf(added.body.data, "Veer");
      expect(messageOf(await remove(uma.id))).toMatch(/Choose another one first/);

      const moved = await on(rsvp(), "patch", projectId, `/guests/${veer.id}`, { isPrimary: true });
      expect(moved.body.data.guests).toMatchObject([
        { firstName: "Veer", isPrimary: true },
        { firstName: "Uma", isPrimary: false },
      ]);
      expect(names((await remove(uma.id)).body.data)).toEqual(["Veer"]);
      expect((await remove(uma.id)).status).toBe(404);
    });

    it("have an age only while they are children", async () => {
      const home = await guests.household(projectId, {
        guests: [{ firstName: "Uma" }, { firstName: "Tuhin", ageBand: "child", age: 9 }],
      });
      const edit = (name: string, body: object) =>
        on(rsvp(), "patch", projectId, `/guests/${guestOf(home, name).id}`, body);
      const refusal = { age: "Only a child has an age here" };
      expect(faultsOf(await edit("Uma", { age: 30 }))).toHaveProperty("age");
      expect(faultsOf(await edit("Uma", { age: 12 }))).toEqual(refusal);
      expect(faultsOf(await edit("Tuhin", { ageBand: "adult", age: 9 }))).toEqual(refusal);
      const grown = await edit("Tuhin", { ageBand: "adult" });
      expect(guestOf(grown.body.data, "Tuhin")).toMatchObject({ ageBand: "adult", age: null });
      const young = await edit("Uma", { ageBand: "child", age: 12 });
      expect(guestOf(young.body.data, "Uma")).toMatchObject({ ageBand: "child", age: 12 });
    });

    it("are 50 at most", async () => {
      const people = Array.from({ length: 50 }, (_, index) => ({ firstName: `G${index}` }));
      const home = await guests.household(projectId, { guests: people });
      expect(names(home)).toEqual(people.map(({ firstName }) => firstName));
      const path = `/households/${home.id}/guests`;
      const more = await on(rsvp(), "post", projectId, path, { firstName: "One more" });
      expect(more.status).toBe(409);
    });

    it("leaves one main contact when two are chosen at the same moment", async () => {
      const home = await guests.household(projectId, {
        guests: [{ firstName: "A" }, { firstName: "B" }, { firstName: "C" }],
      });
      const choose = (name: string) =>
        on(rsvp(), "patch", projectId, `/guests/${guestOf(home, name).id}`, { isPrimary: true });
      const answers = await Promise.all([choose("B"), choose("C")]);
      expect(answers.map(({ status }) => status)).toEqual([200, 200]);
      expect((await read(home.id)).guests.filter((one) => one.isPrimary)).toHaveLength(1);
    });
  });

  describe("who writes them (permission-matrix §5.10)", () => {
    it("lets Hospitality correct a guest, and add or take off nobody", async () => {
      const home = await guests.household(projectId, {
        guests: [{ firstName: "Uma" }, { firstName: "Veer" }],
      });
      const veer = `/guests/${guestOf(home, "Veer").id}`;
      const path = `/households/${home.id}`;
      const as = (
        subject: string,
        method: "post" | "patch" | "delete",
        at: string,
        body?: object,
      ) => on(subject, method, projectId, at, body);
      const corrected = await as(host.subject, "patch", veer, { city: "Jaipur" });
      expect(guestOf(corrected.body.data, "Veer").city).toBe("Jaipur");
      expect((await as(host.subject, "patch", path, { language: "hi" })).status).toBe(200);
      const body = { name: "Mine", side: "groom", guests: [{ firstName: "Me" }] };
      const refused = [
        await as(host.subject, "post", "/households", body),
        await as(host.subject, "post", `${path}/guests`, { firstName: "Me" }),
        await as(host.subject, "delete", veer),
        await as(host.subject, "delete", path),
        // A Project Manager adds and changes, and takes nobody off.
        await as("local:pm", "delete", veer),
        await as("local:pm", "delete", path),
      ];
      expect(refused.map(({ status }) => status)).toEqual(refused.map(() => 403));
      expect((await as("local:pm", "post", "/households", body)).status).toBe(201);
      expect((await as("local:admin", "delete", veer)).status).toBe(200);
    });

    it("is not there for whoever is not on the wedding, nor under another wedding's name", async () => {
      const home = await guests.household(projectId);
      const [guest] = home.guests;
      const outsider = await guests.suite.staff("outsider", "rsvp_team");
      const family = await guests.suite.family("sharma", projectId);
      const people = [outsider.subject, family.subject, "local:cd", "local:sm"];
      const calls = (subject: string, wedding: string) => [
        on(subject, "get", wedding, `/households/${home.id}`),
        on(subject, "patch", wedding, `/households/${home.id}`, { name: "Mine" }),
        on(subject, "delete", wedding, `/households/${home.id}`),
        on(subject, "post", wedding, `/households/${home.id}/guests`, { firstName: "Me" }),
        on(subject, "patch", wedding, `/guests/${guest?.id}`, { firstName: "Me" }),
        on(subject, "delete", wedding, `/guests/${guest?.id}`),
      ];
      for (const subject of people) {
        for (const res of await Promise.all(calls(subject, projectId))) {
          expect(res.status, subject).toBe(404);
        }
      }
      const other = await guests.guestWedding("Another");
      for (const wedding of [other, NOBODY]) {
        for (const res of await Promise.all(calls(rsvp(), wedding))) {
          expect(res.status).toBe(404);
        }
      }
      expect(await read(home.id)).toEqual(home);
    });

    it("takes no change once the wedding is closed", async () => {
      const closed = await guests.guestWedding("Closed");
      const home = await guests.household(closed);
      const { weddingProject } = guests.suite.prisma;
      const data = { status: "closed", closedAt: new Date() } as const;
      await weddingProject.update({ where: { id: closed }, data });
      const path = `/households/${home.id}`;
      expect((await on(rsvp(), "patch", closed, path, { name: "Late" })).status).toBe(409);
      expect((await on(rsvp(), "delete", closed, path)).status).toBe(409);
      expect((await on(rsvp(), "get", closed, path)).body.data).toEqual(home);
    });
  });

  it("writes in the history which fields changed, and none of what they say", async () => {
    const home = await guests.household(projectId, {
      name: "Quiet family",
      guests: [{ firstName: "Uma", phone: "98200 11224" }, { firstName: "Veer" }],
    });
    const uma = guestOf(home, "Uma");
    const veer = guestOf(home, "Veer");
    await on(rsvp(), "patch", projectId, `/households/${home.id}`, { name: "Loud family" });
    // The same again changes nothing, and is no event.
    await on(rsvp(), "patch", projectId, `/households/${home.id}`, { name: "Loud family" });
    const change = { firstName: "Umang", whatsappNumber: "98200 11225" };
    await on(rsvp(), "patch", projectId, `/guests/${uma.id}`, change);
    await on(rsvp(), "patch", projectId, `/guests/${veer.id}`, { isPrimary: true });
    await on(rsvp(), "delete", projectId, `/guests/${uma.id}`);

    const homeEvents = await auditsOf(guests.suite, home.id);
    expect(homeEvents).toMatchObject([
      { action: "create", projectId, afterJson: { guestIds: [uma.id, veer.id] } },
      { action: "update", projectId, afterJson: { changedFields: ["name"] } },
    ]);
    const events = [...homeEvents, ...(await auditsOf(guests.suite, uma.id))];
    expect(events.slice(2)).toMatchObject([
      { action: "update", afterJson: { changedFields: ["firstName", "whatsappNumber"] } },
      { action: "delete", afterJson: { familyGroupId: home.id } },
    ]);
    expect((await auditsOf(guests.suite, veer.id))[0]).toMatchObject({
      afterJson: { changedFields: ["isPrimary"] },
    });
    expect(JSON.stringify(events)).not.toMatch(/Quiet|Loud|Uma|98200/);
  });
});
