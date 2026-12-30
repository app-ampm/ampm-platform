import type { GuestHelpItem, GuestLink } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { GuestHelpClaims } from "../src/modules/guests/help/guest-help-claims.service.js";
import { auditsOf, NOBODY } from "./functions-suite.js";
import { DEV_BOT_CHECK, secretOf, startRsvp, type RsvpSuite } from "./rsvp-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

const day = (date: string): string => `${YEAR}-11-${date}`;

/** The links as the team hands them out (TW-54, AC-10.5, phase 3 slice 2a, D-364). A suite wedding runs from 20 to 22 November. */
describe("The links a team hands out (e2e)", () => {
  let rsvp: RsvpSuite;
  let other: Login;
  let host: Login;
  let manager: Login;
  let projectId: string;
  const team = () => rsvp.rsvp.subject;

  beforeAll(async () => {
    rsvp = await startRsvp("E2E-Links");
    host = await rsvp.suite.staff("host", "hospitality");
    manager = await rsvp.suite.staff("manager", "project_manager");
    other = await rsvp.suite.staff("other", "rsvp_team");
    projectId = await rsvp.rsvpWedding("Handed out", host, manager);
    await rsvp.household(projectId, {
      name: "Sen family",
      guests: [{ firstName: "Asha", lastName: "Sen", phone: "+91 98765 00101" }],
    });
  });
  beforeEach(() => rsvp.forgetTries());
  afterAll(() => rsvp.suite.close());

  const links = (subject: string, method: "get" | "post" | "patch", path = "", body?: object) =>
    rsvp.on(subject, method, projectId, `/guest-links${path}`, body);
  const help = async (query = "", subject = team()): Promise<GuestHelpItem[]> => {
    const res = await rsvp.on(subject, "get", projectId, `/guest-help${query}`);
    expect(res.status).toBe(200);
    return res.body.data.items as GuestHelpItem[];
  };

  describe("AC-10.5: a link that no longer opens", () => {
    it("refuses a stopped link, and the new one works while the old one still fails", async () => {
      const own = await rsvp.household(projectId, { name: "Rao family" });
      const first = await rsvp.link(projectId, { scope: "household", householdId: own.id });
      const res = await links(team(), "post", `/${first.id}/replace`);
      expect(res.status).toBe(201);
      const second = res.body.data as GuestLink;
      expect(second).toMatchObject({
        state: "open",
        household: { id: own.id, name: "Rao family" },
      });
      expect(await rsvp.open(first.secret)).toMatchObject({
        state: "stopped",
        wedding: null,
        contact: { phone: "+919820011122" },
      });
      expect((await rsvp.open(secretOf(second))).state).toBe("open");
      const list = await links(team(), "get", `?householdId=${own.id}`);
      expect(list.body.data.items).toMatchObject([
        { id: second.id, state: "open" },
        { id: first.id, state: "stopped", url: null },
      ]);
      expect(
        (await links(team(), "get", `?householdId=${own.id}&state=open`)).body.data.items,
      ).toHaveLength(1);
    });

    it("closes after its last day, and opens again when the team gives it another", async () => {
      const own = await rsvp.household(projectId, { name: "Das family" });
      const link = await rsvp.link(projectId, { scope: "household", householdId: own.id });
      const { prisma } = rsvp.suite;
      const yesterday = new Date(Date.now() - 30 * 60 * 60 * 1000);
      await prisma.rsvpToken.update({ where: { id: link.id }, data: { lastDay: yesterday } });
      expect((await rsvp.open(link.secret)).state).toBe("expired");
      const expired = await links(team(), "get", "?state=expired");
      expect(expired.body.data.items).toMatchObject([{ id: link.id, state: "expired" }]);
      const start = await rsvp.guest("post", "start", { token: link.secret });
      expect(start.status).toBe(409);
      const longer = await links(team(), "patch", `/${link.id}`, { lastDay: day("01") });
      expect(longer.body.data).toMatchObject({ state: "open", opensUntil: day("01") });
      expect((await rsvp.open(link.secret)).state).toBe("open");
    });

    it("leaves a request for a new link with the team, whoever asks", async () => {
      const link = await rsvp.link(projectId, { scope: "side", side: "groom" });
      const who = {
        token: link.secret,
        name: "Vikram Das",
        phone: "+91 98765 00102",
        botToken: DEV_BOT_CHECK,
      };
      expect((await rsvp.guest("post", "new-link", who)).status).toBe(409);
      await links(team(), "post", `/${link.id}/stop`);
      const asked = await rsvp.guest("post", "new-link", who);
      expect([asked.status, asked.body.data]).toEqual([200, { result: "held" }]);
      expect(await help("?kind=new_link")).toMatchObject([
        { kind: "new_link", name: "Vikram Das", phone: "+919876500102", link: { side: "groom" } },
      ]);
    });

    it("says it is over once the wedding is closed, and takes no name after that", async () => {
      const closing = await rsvp.rsvpWedding("Closing");
      const link = await rsvp.link(closing, { scope: "wedding" });
      const old = await rsvp.link(closing, { scope: "side", side: "groom" });
      await rsvp.on(team(), "post", closing, `/guest-links/${old.id}/stop`);
      const { prisma } = rsvp.suite;
      const closed = { status: "closed", closedAt: new Date() } as const;
      await prisma.weddingProject.update({ where: { id: closing }, data: closed });
      for (const { secret } of [link, old]) {
        expect(await rsvp.open(secret)).toMatchObject({ state: "over", wedding: null });
      }
      const who = { name: "Vikram Das", phone: "+91 98765 00102" };
      const asked = { token: old.secret, ...who, botToken: DEV_BOT_CHECK };
      expect((await rsvp.guest("post", "new-link", asked)).status).toBe(409);
      // Nor from a page that was open when it was closed.
      const claim = { projectId: closing, linkId: link.id, kind: "match", ...who } as const;
      await expect(rsvp.suite.app.get(GuestHelpClaims).keep(claim)).rejects.toThrow();
      expect(await prisma.guestSupportRequest.count({ where: { projectId: closing } })).toBe(0);
      const again = await rsvp.on(team(), "post", closing, "/guest-links", {
        scope: "side",
        side: "bride",
      });
      expect(again.status).toBe(409);
      expect((await rsvp.on(team(), "post", closing, `/guest-links/${link.id}/stop`)).status).toBe(
        200,
      );
    });
  });

  describe("making links", () => {
    it("makes one at a time for each household, side and wedding", async () => {
      const wanted = { scope: "side", side: "bride" };
      const both = await Promise.all([
        links(team(), "post", "", wanted),
        links(team(), "post", "", wanted),
      ]);
      expect(both.map(({ status }) => status).sort()).toEqual([201, 409]);
    });

    it("needs a number guests can ring", async () => {
      const bare = await rsvp.guestWedding("No number");
      const res = await rsvp.on(team(), "post", bare, "/guest-links", { scope: "wedding" });
      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain("phone guests can ring");
    });

    it("opens no later than the wedding, and refuses a day that is over", async () => {
      const late = { scope: "wedding", lastDay: day("23") };
      const past = { scope: "wedding", lastDay: "2026-01-01" };
      for (const body of [late, past]) {
        const res = await links(team(), "post", "", body);
        expect([res.status, res.body.error.details[0].path]).toEqual([400, "lastDay"]);
      }
      const res = await links(team(), "post", "", { scope: "wedding", lastDay: day("22") });
      expect(res.body.data).toMatchObject({ lastDay: day("22"), opensUntil: day("22") });
    });

    it("closes with a wedding that now ends before the link's own last day", async () => {
      const earlier = await rsvp.rsvpWedding("Earlier");
      const link = await rsvp.link(earlier, { scope: "wedding", lastDay: day("22") });
      await rsvp.suite.prisma.weddingProject.update({
        where: { id: earlier },
        data: {
          dateFrom: new Date(`${day("19")}T00:00:00Z`),
          dateTo: new Date(`${day("20")}T00:00:00Z`),
        },
      });
      const list = await rsvp.on(team(), "get", earlier, "/guest-links?state=open");
      expect(list.body.data.items).toMatchObject([{ id: link.id, opensUntil: day("20") }]);
    });

    it("follows the wedding's last day when it moves", async () => {
      const moving = await rsvp.rsvpWedding("Moving");
      const link = await rsvp.link(moving, { scope: "wedding" });
      expect(link).toMatchObject({ lastDay: null, opensUntil: day("22") });
      await rsvp.suite.prisma.weddingProject.update({
        where: { id: moving },
        data: { dateTo: new Date(`${day("24")}T00:00:00Z`) },
      });
      const list = await rsvp.on(team(), "get", moving, "/guest-links");
      expect(list.body.data.items).toMatchObject([{ id: link.id, opensUntil: day("24") }]);
    });

    it("answers 404 for a household of another wedding, and for one that is nobody's", async () => {
      const elsewhere = await rsvp.rsvpWedding("Elsewhere");
      const theirs = await rsvp.household(elsewhere, { name: "Theirs" });
      for (const householdId of [theirs.id, NOBODY]) {
        const res = await links(team(), "post", "", { scope: "household", householdId });
        expect(res.status).toBe(404);
      }
    });

    it("keeps each issue and stop in the history, and never the link itself", async () => {
      const own = await rsvp.household(projectId, { name: "Bose family" });
      const link = await rsvp.link(projectId, { scope: "household", householdId: own.id });
      await links(team(), "post", `/${link.id}/stop`);
      await links(team(), "post", `/${link.id}/stop`);
      const events = await auditsOf(rsvp.suite, link.id);
      expect(events.map(({ action }) => action)).toEqual(["create", "update"]);
      expect(JSON.stringify(events)).not.toContain("rvl_");
    });
  });

  describe("who hands them out", () => {
    it("is the RSVP team and the project manager of the wedding; hospitality has only the help", async () => {
      expect((await links(manager.subject, "get")).status).toBe(200);
      expect((await links(host.subject, "get")).status).toBe(404);
      expect((await links(other.subject, "get")).status).toBe(404);
      expect((await links(other.subject, "post", "", { scope: "wedding" })).status).toBe(404);
      expect((await rsvp.on(host.subject, "get", projectId, "/guest-help")).status).toBe(200);
      expect((await rsvp.on(other.subject, "get", projectId, "/guest-help")).status).toBe(404);
    });

    it("shows where a link stands without its address to somebody who may only read them", async () => {
      const { prisma } = rsvp.suite;
      const capability = { connect: { capabilityKey: "guests.rsvp_tokens.read:all" } };
      const { id: roleId, roleKey } = await prisma.role.create({
        data: {
          ...{ roleKey: "e2e_links_reader", name: "E2E links reader", isSystem: false },
          grants: { create: { capability } },
        },
      });
      try {
        const reader = await rsvp.suite.staff("reader", roleKey);
        await rsvp
          .household(projectId, { name: "Bose family" })
          .then(({ id: householdId }) => rsvp.link(projectId, { scope: "household", householdId }));
        const [seen] = (await links(reader.subject, "get")).body.data.items;
        expect(seen).toMatchObject({ state: "open", url: null });
        const [handed] = (await links(team(), "get")).body.data.items;
        expect(handed).toMatchObject({ id: seen.id, url: expect.stringContaining("http") });
      } finally {
        await prisma.userRole.deleteMany({ where: { roleId } });
        await prisma.roleGrant.deleteMany({ where: { roleId } });
        await prisma.role.delete({ where: { id: roleId } });
      }
    });
  });
});
