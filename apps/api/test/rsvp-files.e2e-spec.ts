import type { RsvpHousehold } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { startReplies, type RepliesSuite } from "./rsvp-reply-suite.js";

const MINUTE_MS = 60_000;

/** The days a household comes to, as files (GR-07, phase 3 slice 2d, D-369). */
describe("A guest's files (e2e)", () => {
  let on: RepliesSuite;

  beforeAll(async () => {
    on = await startReplies("E2E-RsvpFiles");
    const { prisma } = on.rsvp.suite;
    await prisma.weddingFunction.update({
      where: { id: on.haldi },
      data: { dressCode: "Yellow", functionDate: new Date("2030-02-12T00:00:00Z") },
    });
    const line = { startTime: new Date("1970-01-01T18:00:00Z"), title: "The surprise dance" };
    await prisma.functionProgrammeItem.create({ data: { functionId: on.haldi, ...line } });
  });
  beforeEach(() => on.rsvp.forgetTries());
  afterAll(() => on.rsvp.suite.close());

  const asked = (session: string, as: string) => on.rsvp.guest("post", "files", { as }, session);
  const linkOf = async (session: string, as: string): Promise<string> => {
    const res = await asked(session, as);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return (res.body.data as { url: string }).url;
  };
  /** Asha comes to the haldi alone; nobody comes to the sangeet. */
  const replied = async () => {
    const page = await on.opened();
    const reply = on.replyOf(page.household);
    const guests = reply.guests.map((guest) => ({
      ...guest,
      answers: guest.answers.map(({ functionId }) => ({
        functionId,
        isComing: functionId === on.haldi,
      })),
    }));
    expect((await on.send(page.session, { ...reply, guests })).status).toBe(200);
    return page;
  };

  it("keeps the days somebody comes to, for a calendar, and tells no line of how they go", async () => {
    const { session } = await replied();
    const res = await on.rsvp.guest("get", await linkOf(session, "calendar"));
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("text/calendar; charset=utf-8");
    expect(res.headers["cache-control"]).toBe("private, no-store");
    expect(res.text.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(res.text).toContain("SUMMARY:Haldi");
    expect(res.text).toContain("What to wear: Yellow");
    expect(res.text).not.toMatch(/surprise|Asha|Sen/);
  });

  it("prints them as a PDF", async () => {
    const { session } = await replied();
    const res = await on.rsvp.guest("get", await linkOf(session, "pdf")).responseType("blob");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toBe("application/pdf");
    expect((res.body as Buffer).subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("asks for the yes first, and has nothing for a household that comes to nothing", async () => {
    const { session, link, household } = await on.opened();
    expect((await asked(session, "calendar")).status).toBe(404);
    const { sessionToken: unsure } = await on.rsvp.start(link.secret);
    expect((await asked(unsure, "calendar")).status).toBe(401);
    expect((await on.rsvp.guest("post", "files", { as: "calendar" })).status).toBe(401);
    expect(await on.repliesOf(household)).toEqual([]);
  });

  it("opens an address for 15 minutes, and no longer than the link of the household", async () => {
    const { session, link } = await replied();
    const url = await linkOf(session, "calendar");
    vi.useFakeTimers({ now: Date.now() + 16 * MINUTE_MS, toFake: ["Date"] });
    expect((await on.rsvp.guest("get", url)).status).toBe(404);
    vi.useRealTimers();
    expect((await on.rsvp.guest("get", url.replace(".ics", ".pdf"))).status).toBe(404);
    expect((await on.rsvp.guest("get", url)).status).toBe(200);
    await on.rsvp.suite.prisma.rsvpToken.update({
      where: { id: link.id },
      data: { revokedAt: new Date() },
    });
    expect((await on.rsvp.guest("get", url)).status).toBe(404);
  });

  it("says whether AMPM has an email address to answer to, and never which", async () => {
    const { session, household } = await on.opened();
    const read = async () => {
      const res = await on.rsvp.guest("get", "household", undefined, session);
      return res.body.data as RsvpHousehold;
    };
    expect((await read()).canEmail).toBe(false);
    await on.rsvp.suite.prisma.guest.update({
      where: { id: household.guests[0]?.id ?? "" },
      data: { email: "asha@example.com" },
    });
    const shown = await read();
    expect(shown.canEmail).toBe(true);
    expect(JSON.stringify(shown)).not.toContain("asha@example.com");
  });
});
