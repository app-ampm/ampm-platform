import type { Household } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, NOBODY } from "./functions-suite.js";
import { GUESTS, startGuests, type GuestsSuite } from "./guests-suite.js";
import type { Login } from "./weddings-suite.js";

const ALLERGY = "Peanuts, severe";
const RAMP = "A ramp, and a room near the lift";
const NOTE = "Seat them away from the band";
const UNTOLD = { allergiesText: null, accessibilityNeeds: null };

/**
 * What few people read of a guest (AC-10.7, permission-matrix §4 and §5.10, D-354): what they are allergic to and
 * need, the team's notes, and how the wedding asks.
 */
describe("A guest's private parts (e2e)", () => {
  let guests: GuestsSuite;
  let host: Login;
  let creative: Login;
  let projectId: string;
  let home: Household;
  let guestId: string;
  const on: GuestsSuite["on"] = (...request) => guests.on(...request);
  const rsvp = () => guests.rsvp.subject;

  beforeAll(async () => {
    guests = await startGuests("E2E-GuestPrivate");
    host = await guests.suite.staff("host", "hospitality");
    creative = await guests.suite.staff("creative", "creative");
    projectId = await guests.guestWedding("Private", host, creative);
    home = await guests.household(projectId, {
      guests: [{ firstName: "Uma" }, { firstName: "V" }],
    });
    guestId = home.guests[0]?.id ?? "";
    // The project manager leads it, and is not on its team until put there.
    const { userId } = { userId: await guests.suite.userId("local:pm") };
    await guests.suite.prisma.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      update: {},
      create: { projectId, userId, projectRole: "project_lead", status: "active" },
    });
  });
  afterAll(() => guests.suite.close());

  const needsPath = () => `/households/${home.id}/needs`;
  const notesPath = () => `/households/${home.id}/notes`;

  it("AC-10.7: tells what a guest needs to the RSVP team, Hospitality, the Project Manager and the Super Admin", async () => {
    const written = { allergiesText: ` ${ALLERGY} `, accessibilityNeeds: RAMP };
    const first = { ...written, was: UNTOLD };
    const kept = await on(rsvp(), "put", projectId, `/guests/${guestId}/needs`, first);
    expect(kept.status).toBe(200);
    const needs = { allergiesText: ALLERGY, accessibilityNeeds: RAMP };
    expect(kept.body.data).toEqual(needs);

    for (const subject of [rsvp(), host.subject, "local:pm", "local:admin"]) {
      const res = await on(subject, "get", projectId, needsPath());
      expect(res.body.data, subject).toEqual({ guests: [{ guestId, ...needs }] });
      const again = { ...written, was: needs };
      const write = await on(subject, "put", projectId, `/guests/${guestId}/needs`, again);
      expect(write.status, subject).toBe(subject === rsvp() ? 200 : 403);
    }
    const family = await guests.suite.family("sharma", projectId);
    const outsider = await guests.suite.staff("outsider", "hospitality");
    for (const subject of [creative.subject, family.subject, outsider.subject, "local:sm"]) {
      const at = (path: string) => on(subject, "get", projectId, path);
      expect((await at(needsPath())).status, subject).toBe(404);
      expect((await at(notesPath())).status, subject).toBe(404);
    }
  });

  it("never takes away what was written while the form was open (D-365)", async () => {
    const other = home.guests[1]?.id ?? "";
    const path = `/guests/${other}/needs`;
    const told = { allergiesText: "Peanuts", accessibilityNeeds: null };
    await guests.suite.prisma.guest.update({ where: { id: other }, data: told });
    const late = { allergiesText: null, accessibilityNeeds: RAMP, was: UNTOLD };
    expect((await on(rsvp(), "put", projectId, path, late)).status).toBe(409);
    const select = { allergiesText: true, accessibilityNeeds: true };
    const kept = () => guests.suite.prisma.guest.findUnique({ where: { id: other }, select });
    expect(await kept()).toEqual(told);
    const cleared = await on(rsvp(), "put", projectId, path, { ...UNTOLD, was: told });
    expect(cleared.status).toBe(200);
    expect(await kept()).toEqual(UNTOLD);
  });

  it("keeps the team's notes for the RSVP team and the Super Admin to write, and Hospitality to read", async () => {
    const note = { internalNotes: NOTE };
    const onHome = await on(rsvp(), "put", projectId, notesPath(), note);
    expect(onHome.body.data).toEqual(note);
    const onGuest = await on("local:admin", "put", projectId, `/guests/${guestId}/notes`, note);
    expect(onGuest.body.data).toEqual(note);
    for (const subject of [host.subject, "local:pm"]) {
      const res = await on(subject, "get", projectId, notesPath());
      expect(res.body.data).toEqual({ ...note, guests: [{ guestId, ...note }] });
      expect((await on(subject, "put", projectId, notesPath(), note)).status).toBe(403);
    }
    const cleared = { internalNotes: "  " };
    await on(rsvp(), "put", projectId, `/guests/${guestId}/notes`, cleared);
    const left = await on(rsvp(), "get", projectId, notesPath());
    expect(left.body.data).toEqual({ ...note, guests: [] });
  });

  it("puts none of it beside the guest, in a list or in the history, whoever asks", async () => {
    const answers = [
      await on("local:admin", "get", projectId, `/households/${home.id}`),
      await on(rsvp(), "patch", projectId, `/guests/${guestId}`, { city: "Jaipur" }),
      await guests.suite.call("local:admin", "get", `${GUESTS}?projectId=${projectId}`),
      await guests.suite.call("local:admin", "get", `${GUESTS}?search=peanuts`),
    ];
    const events = [
      ...(await auditsOf(guests.suite, home.id)),
      ...(await auditsOf(guests.suite, guestId)),
    ];
    expect(events.length).toBeGreaterThan(3);
    const told = JSON.stringify([answers.map(({ body }) => body), events]);
    for (const secret of [ALLERGY, RAMP, NOTE]) expect(told).not.toContain(secret);
    expect(JSON.stringify(answers.map(({ body }) => body))).not.toMatch(
      /allerg|accessib|internal/i,
    );
    expect(events.map(({ afterJson }) => afterJson)).toContainEqual({
      changedFields: ["allergiesText", "accessibilityNeeds"],
    });
  });

  it("does not find a guest or a household under another wedding", async () => {
    const other = await guests.guestWedding("Elsewhere");
    const needs = { ...UNTOLD, was: UNTOLD };
    const note = { internalNotes: "x" };
    for (const wedding of [other, NOBODY]) {
      const refused = [
        await on(rsvp(), "get", wedding, needsPath()),
        await on(rsvp(), "get", wedding, notesPath()),
        await on(rsvp(), "put", wedding, notesPath(), note),
        await on(rsvp(), "put", wedding, `/guests/${guestId}/needs`, needs),
        await on(rsvp(), "put", wedding, `/guests/${guestId}/notes`, note),
      ];
      expect(refused.map(({ status }) => status)).toEqual(refused.map(() => 404));
    }
  });

  describe("how the wedding asks", () => {
    const path = "/guest-settings";
    const settings = {
      replyBy: null,
      rsvpPhone: null,
      rsvpHours: null,
      asksTravel: false,
      asksRooms: false,
      asksIdentity: false,
      isShownToFamily: false,
    };

    it("asks nothing but the answer until somebody sets more", async () => {
      expect((await on(host.subject, "get", projectId, path)).body.data).toEqual({
        ...settings,
        // Its store is not set up here (D-392).
        canAskIdentity: false,
      });
      const { dateFrom } = await guests.suite.prisma.weddingProject.findUniqueOrThrow({
        where: { id: projectId },
        select: { dateFrom: true },
      });
      const firstDay = dateFrom.toISOString().slice(0, 10);
      const next = { ...settings, replyBy: firstDay, rsvpPhone: "98200 11226", asksTravel: true };
      const written = await on(rsvp(), "put", projectId, path, next);
      const said = { ...next, rsvpPhone: "+919820011226", canAskIdentity: false };
      expect(written.body.data).toEqual(said);
      expect((await on(host.subject, "get", projectId, path)).body.data).toEqual(written.body.data);

      const late = { ...next, replyBy: `${Number(firstDay.slice(0, 4)) + 1}-01-01` };
      const refused = await on(rsvp(), "put", projectId, path, late);
      expect(refused.body.error.details).toEqual([
        { path: "replyBy", message: "Choose a day before the wedding starts" },
      ]);
    });

    it("is set by whoever puts guests on the list, and read by all who see them", async () => {
      for (const subject of ["local:pm", "local:admin"]) {
        const res = await on(subject, "put", projectId, path, { ...settings, asksRooms: true });
        expect(res.status, subject).toBe(200);
      }
      expect((await on(host.subject, "put", projectId, path, settings)).status).toBe(403);
      for (const method of ["get", "put"] as const) {
        expect((await on(creative.subject, method, projectId, path, settings)).status).toBe(404);
      }
      const { id } = await guests.suite.prisma.weddingGuestSettings.findUniqueOrThrow({
        where: { projectId },
      });
      const [first] = await auditsOf(guests.suite, id);
      expect(first?.afterJson).toEqual({ changedFields: ["replyBy", "rsvpPhone", "asksTravel"] });
    });
  });
});
