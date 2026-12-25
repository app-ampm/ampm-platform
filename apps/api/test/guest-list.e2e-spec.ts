import type { GuestCounts, GuestListItem, GuestPage } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NOBODY } from "./functions-suite.js";
import { GUESTS, startGuests, type GuestsSuite } from "./guests-suite.js";
import type { Login } from "./weddings-suite.js";

/**
 * The guests in lists (TW-50, phase 3 slice 1a, D-354): page after page without a gap (AC-23.1), the filters together
 * (AC-23.2), and only the weddings a person is on.
 */
describe("The guest list (e2e)", () => {
  let guests: GuestsSuite;
  const rsvp = () => guests.rsvp.subject;

  beforeAll(async () => {
    guests = await startGuests("E2E-GuestList");
  });
  afterAll(() => guests.suite.close());

  const ask = async (subject: string, query: object) => {
    const words = new URLSearchParams(query as Record<string, string>);
    return guests.suite.call(subject, "get", `${GUESTS}?${words}`);
  };
  const list = async (query: object, subject = rsvp()): Promise<GuestPage> => {
    const res = await ask(subject, query);
    expect(res.status).toBe(200);
    return res.body.data as GuestPage;
  };
  const counts = async (query: object, subject = rsvp()): Promise<GuestCounts> => {
    const words = new URLSearchParams(query as Record<string, string>);
    const res = await guests.suite.call(subject, "get", `${GUESTS}/counts?${words}`);
    expect(res.status).toBe(200);
    return res.body.data as GuestCounts;
  };
  /** Every page of a list, one after another; `between` runs once, after the third. */
  async function walk(query: object, between: () => Promise<void> = async () => {}) {
    const seen: GuestListItem[] = [];
    const sizes: number[] = [];
    let cursor: string | null = null;
    do {
      const page: GuestPage = await list({ ...query, ...(cursor ? { cursor } : {}) });
      seen.push(...page.items);
      sizes.push(page.items.length);
      cursor = page.nextCursor;
      if (sizes.length === 3) await between();
    } while (cursor !== null);
    return { ids: seen.map(({ id }) => id), sizes, seen };
  }

  describe("AC-23.1: a wedding of 1,200", () => {
    const HOUSEHOLDS = 400;
    let projectId: string;

    beforeAll(async () => {
      projectId = await guests.guestWedding("Twelve hundred");
      const { familyGroup, guest } = guests.suite.prisma;
      const by = { projectId, source: "import" } as const;
      const homes = await familyGroup.createManyAndReturn({
        data: Array.from({ length: HOUSEHOLDS }, (_, index) => ({
          ...by,
          // Many homes share a name, and many people both names, so the order has ties to settle.
          name: `Family ${index % 90}`,
          side: index % 2 === 0 ? ("bride" as const) : ("groom" as const),
        })),
        select: { id: true },
      });
      await guest.createMany({
        data: homes.flatMap(({ id: familyGroupId }, home) =>
          [0, 1, 2].map((place) => ({
            ...by,
            familyGroupId,
            firstName: `Guest ${(home * 3 + place) % 70}`,
            lastName: place === 2 ? null : `Name ${home % 7}`,
            isGroupPrimary: place === 0,
          })),
        ),
      });
    });

    it.each(["name", "household"])(
      "sorted by %s, gives each guest once, 50 at a time",
      async (sort) => {
        const { ids, sizes } = await walk({ projectId, sort });
        expect(sizes).toEqual(Array.from({ length: 24 }, () => 50));
        expect(new Set(ids).size).toBe(1_200);
      },
    );

    it("keeps a household together, its main contact first", async () => {
      const { seen } = await walk({ projectId, sort: "household", limit: 100 });
      const homes = seen.map(({ household }) => household.id);
      const starts = homes.filter((id, index) => id !== homes[index - 1]);
      expect(starts).toHaveLength(HOUSEHOLDS);
      expect(seen.filter((_, index) => index % 3 === 0).every((one) => one.isPrimary)).toBe(true);
    });

    it("misses nobody and repeats nobody when some come and go meanwhile", async () => {
      const before = (await walk({ projectId })).ids;
      let gone = "";
      const { ids } = await walk({ projectId }, async () => {
        const extra = { name: "Family 3", guests: [{ firstName: "Aaa" }, { firstName: "Zzz" }] };
        await guests.household(projectId, extra);
        // The very guest the third page ended on: the fourth goes on from where they were.
        gone = before[149] as string;
        await guests.suite.prisma.guest.update({
          where: { id: gone },
          data: { status: "removed", deletedAt: new Date() },
        });
      });
      expect(new Set(ids).size).toBe(ids.length);
      expect(before.filter((id) => !ids.includes(id))).toEqual([]);
      // "Zzz" was still to come; "Aaa" stands before the pages already read.
      expect(ids).toHaveLength(1_201);
      expect((await list({ projectId, limit: 1 })).items[0]?.firstName).toBe("Aaa");
      expect((await walk({ projectId })).ids).not.toContain(gone);
    });

    it("counts them all, and those of each side", async () => {
      const all = await counts({ projectId });
      expect(all).toMatchObject({ guests: 1_201, households: HOUSEHOLDS + 1 });
      expect(all.sides).toEqual([
        { side: "bride", guests: expect.any(Number) },
        { side: "groom", guests: expect.any(Number) },
      ]);
      expect(all.sides.reduce((sum, one) => sum + one.guests, 0)).toBe(1_201);
      expect(all.diets).toEqual([{ diet: null, guests: 1_201 }]);
    });
  });

  describe("AC-23.2: the filters together", () => {
    it("leaves exactly those that all of them leave alone", async () => {
      const projectId = await guests.guestWedding("Filters");
      const sangeet = await guests.add(projectId);
      const haldi = await guests.add(projectId, { name: "Haldi" });
      const STATUSES = ["attending", "not_attending", "tentative", "no_response"] as const;
      let turn = 0;
      for (const side of ["bride", "groom"] as const) {
        for (const tier of ["VIP", "Family"]) {
          for (const first of STATUSES) {
            const home = await guests.household(projectId, {
              side,
              tier,
              guests: [{ firstName: "Asha" }, { firstName: "Bela", dietaryPreference: "jain" }],
            });
            for (const { id } of home.guests) {
              await guests.answer(projectId, id, sangeet.id, first);
              // Only some are asked to the second one, each time with another answer.
              const other = STATUSES[(turn += 1) % 4] ?? "attending";
              if (turn % 3 !== 0) await guests.answer(projectId, id, haldi.id, other);
            }
          }
        }
      }
      const { seen } = await walk({ projectId, limit: 100 });
      expect(seen).toHaveLength(32);

      for (const functionId of [sangeet.id, haldi.id]) {
        for (const attendance of STATUSES) {
          const query = { projectId, side: "bride", tier: "VIP", functionId, attendance };
          const { items } = await list(query);
          const theirs = seen.filter(
            ({ household, invitedTo }) =>
              household.side === "bride" &&
              household.tier === "VIP" &&
              invitedTo?.some((one) => one.functionId === functionId && one.status === attendance),
          );
          expect(new Set(items.map(({ id }) => id))).toEqual(new Set(theirs.map(({ id }) => id)));
          const { side, ...rest } = query;
          const counted = (await counts(rest)).sides.find((one) => one.side === side);
          expect(counted?.guests ?? 0).toBe(theirs.length);
        }
      }
      const jain = { projectId, functionId: haldi.id, dietaryPreference: "jain" };
      const eaters = seen.filter(
        ({ dietaryPreference, invitedTo }) =>
          dietaryPreference === "jain" && invitedTo?.some((one) => one.name === "Haldi"),
      );
      expect((await counts(jain)).guests).toBe(eaters.length);
    });

    it("finds a guest by every word of their name or their household's", async () => {
      const projectId = await guests.guestWedding("Search");
      const people = [
        { firstName: "Rohan", lastName: "Kapoor" },
        { firstName: "Meera", lastName: "Kapoor" },
      ];
      await guests.household(projectId, { name: "Kapoor, Delhi", guests: people });
      await guests.household(projectId, { name: "Sen", guests: [{ firstName: "Rohan" }] });
      const found = async (search: string) =>
        (await list({ projectId, search })).items.map(({ firstName }) => firstName);
      expect(await found("kapoor rohan")).toEqual(["Rohan"]);
      expect(await found("delhi")).toEqual(["Meera", "Rohan"]);
      expect(await found("ROHAN")).toEqual(["Rohan", "Rohan"]);
      expect(await found("rohan mehta")).toEqual([]);
    });

    it("says nothing of a function that was cancelled, and asks nobody about it", async () => {
      const projectId = await guests.guestWedding("Cancelled");
      const sangeet = await guests.add(projectId);
      const { guests: people } = await guests.household(projectId);
      await guests.answer(projectId, people[0]?.id ?? "", sangeet.id, "attending");
      expect((await list({ projectId })).items[0]?.invitedTo).toEqual([
        { functionId: sangeet.id, name: "Sangeet", kind: sangeet.type.key, status: "attending" },
      ]);
      await guests.at("local:pm", "post", projectId, `/${sangeet.id}/cancel`);
      expect((await list({ projectId })).items[0]?.invitedTo).toEqual([]);
      expect((await list({ projectId, attendance: "attending" })).items).toEqual([]);
    });
  });

  describe("whose weddings", () => {
    let mine: string;
    let theirs: string;
    let host: Login;

    beforeAll(async () => {
      host = await guests.suite.staff("host", "hospitality");
      mine = await guests.guestWedding("Mine", host);
      theirs = await guests.wedding("Theirs");
      await guests.household(mine, { name: "Mine" });
      const other = { name: "Theirs", side: "groom", guests: [{ firstName: "Farah" }] };
      const made = await guests.on("local:admin", "post", theirs, "/households", other);
      expect(made.status).toBe(201);
    });

    const weddings = async (subject: string) =>
      new Set((await list({ limit: 100 }, subject)).items.map(({ projectId }) => projectId));

    it("lists those of the weddings a person is on, and of no other", async () => {
      expect(await weddings(host.subject)).toEqual(new Set([mine]));
      expect((await counts({}, host.subject)).guests).toBe(1);
      // Named outright, another wedding has no guests here, as one that is not there.
      for (const projectId of [theirs, NOBODY]) {
        expect(await list({ projectId }, host.subject)).toEqual({ items: [], nextCursor: null });
        expect((await counts({ projectId }, host.subject)).guests).toBe(0);
      }
      const { items } = await list({ projectId: theirs }, "local:admin");
      expect(items.map(({ household }) => household.name)).toEqual(["Theirs"]);
    });

    it("is not there for the rest of the team, nor for a family", async () => {
      const family = await guests.suite.family("sharma", mine);
      const creative = await guests.suite.staff("creative", "creative", mine);
      const others = ["local:sm", "local:ht", "local:fa", "local:vc", "local:cd"];
      for (const subject of [...others, creative.subject, family.subject]) {
        expect((await ask(subject, {})).status, subject).toBe(404);
        expect((await ask(subject, { projectId: mine })).status, subject).toBe(404);
      }
    });

    it("never shows the guests of a demo's wedding", async () => {
      const { weddingProject } = guests.suite.prisma;
      const sample = await guests.guestWedding("Sample");
      await guests.household(sample);
      expect(await weddings("local:admin")).toContain(sample);
      await weddingProject.update({ where: { id: sample }, data: { isDemo: true } });
      expect(await weddings("local:admin")).not.toContain(sample);
      expect(await weddings(rsvp())).not.toContain(sample);
    });
  });

  it("gives a role that may not read replies the guests alone, and refuses to ask about replies", async () => {
    const { prisma, staff } = guests.suite;
    const projectId = await guests.guestWedding("No replies");
    await guests.household(projectId);
    const key = "guests.family_groups_guests_standard.read:all";
    const { id } = await prisma.grantableCapability.findUniqueOrThrow({
      where: { capabilityKey: key },
      select: { id: true },
    });
    const named = "custom_guest_names_e2e";
    const role = { roleKey: named };
    const grants = { create: { grantableCapabilityId: id } };
    await prisma.role.create({ data: { ...role, name: "Names", isSystem: false, grants } });
    try {
      const reader = await staff("names", named);
      const [first] = (await list({ projectId }, reader.subject)).items;
      expect(first).toMatchObject({ firstName: "Asha" });
      expect(first).not.toHaveProperty("invitedTo");
      const refused = await ask(reader.subject, { projectId, attendance: "attending" });
      expect(refused.status).toBe(403);
    } finally {
      await prisma.userRole.deleteMany({ where: { role } });
      await prisma.roleGrant.deleteMany({ where: { role } });
      await prisma.role.delete({ where: role });
    }
  });

  it("is not there while its own switch is off, or the weddings' is", async () => {
    const projectId = await guests.guestWedding("Switch");
    const { id } = await guests.household(projectId);
    const paths = [
      GUESTS,
      `${GUESTS}/counts`,
      ...["", "/needs", "/notes"].map(
        (part) => `/projects-admin/weddings/${projectId}/households/${id}${part}`,
      ),
      `/projects-admin/weddings/${projectId}/guest-settings`,
    ];
    const answers = async () => {
      const all = paths.map((path) => guests.suite.call("local:admin", "get", path));
      return new Set((await Promise.all(all)).map(({ status }) => status));
    };
    expect(await answers()).toEqual(new Set([200]));
    await guests.guestList(false);
    expect(await answers()).toEqual(new Set([404]));
    const alone = { value: { guests: true } };
    await guests.suite.call("local:admin", "put", "/admin/configurations/feature.flags", alone);
    expect(await answers()).toEqual(new Set([404]));
    await guests.guestList(true);
  });
});
