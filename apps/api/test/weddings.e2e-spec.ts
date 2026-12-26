import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startWeddings, WEDDINGS, YEAR, type WeddingsSuite } from "./weddings-suite.js";

const TAG = "E2E-Weddings";
/** Rhea's seeded wedding: the seeded project manager and creative are on it. */
const SEEDED = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
/** Naina's, which the same team ran five weeks ago. */
const CLOSED = "0192f3a0-7d3e-7b1a-9c2f-0000000000a2";

/**
 * Weddings as staff list, read and edit them (TW-30, TW-32): who reaches which (AC-06.4), who reads the
 * internal notes, what an edit may change, and the switch that hides all of it.
 */
describe("Weddings (e2e)", () => {
  let suite: WeddingsSuite;
  /** On the Project Manager's team; and one led by the Super Admin, which no one else is on. */
  let ours: string;
  let theirs: string;

  beforeAll(async () => {
    suite = await startWeddings(TAG);
    const make = async (name: string, extra: object) => {
      const res = await suite.call(
        "local:admin",
        "post",
        WEDDINGS,
        await suite.minimal(name, extra),
      );
      expect(res.status).toBe(201);
      return res.body.data.projectId as string;
    };
    const jaipur = await suite.prisma.destination.findUniqueOrThrow({ where: { slug: "jaipur" } });
    ours = await make("Ours", { destinationId: jaipur.id, link: NOTHING });
    const admin = await suite.userId("local:admin");
    const later = { dateFrom: `${YEAR}-12-30`, dateTo: `${YEAR + 1}-01-02` };
    theirs = await make("Theirs", { projectLeadUserId: admin, ...later, link: NOTHING });
  });
  afterAll(async () => suite.close());

  const NOTHING = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };
  const get = (subject: string, path = "") => suite.call(subject, "get", `${WEDDINGS}${path}`);
  const patch = (subject: string, id: string, body: object) =>
    suite.call(subject, "patch", `${WEDDINGS}/${id}`, body);
  const listed = async (subject: string, query = "") => {
    const res = await get(subject, `?limit=100${query}`);
    expect(res.status).toBe(200);
    return res.body.data.items.map((item: { id: string }) => item.id) as string[];
  };

  it("lists every wedding to those who read all, and only their own to the others (AC-06.4)", async () => {
    for (const subject of ["local:admin", "local:sm", "local:ht", "local:fa"]) {
      expect(await listed(subject)).toEqual(expect.arrayContaining([SEEDED, ours, theirs]));
    }
    const managers = await listed("local:pm");
    expect(managers).toEqual(expect.arrayContaining([SEEDED, ours]));
    expect(managers).not.toContain(theirs);
    expect(await listed("local:cd")).toEqual([CLOSED, SEEDED]);
  });

  it("answers 404 for a wedding out of reach, as for one that does not exist (AC-06.4)", async () => {
    expect((await get("local:pm", `/${ours}`)).status).toBe(200);
    for (const [subject, id] of [
      ["local:pm", theirs],
      ["local:cd", ours],
      ["local:client", SEEDED],
      ["local:admin", "0192f3a0-7d3e-7b1a-9c2f-0000000000fe"],
    ] as const) {
      expect((await get(subject, `/${id}`)).status).toBe(404);
    }
    expect((await get("local:client")).status).toBe(404);
    expect((await patch("local:pm", theirs, { name: "Mine now" })).status).toBe(404);
  });

  it("stops showing a wedding to someone taken off it, on their next request", async () => {
    const userId = await suite.userId("local:cd");
    const key = { projectId_userId: { projectId: ours, userId } };
    const data = { projectId: ours, userId, projectRole: "staff", status: "active" } as const;
    await suite.prisma.projectMember.create({ data });
    expect((await get("local:cd", `/${ours}`)).status).toBe(200);
    await suite.prisma.projectMember.update({ where: key, data: { status: "removed" } });
    expect((await get("local:cd", `/${ours}`)).status).toBe(404);
    await suite.prisma.projectMember.delete({ where: key });
  });

  it("filters by status, lead, destination, month and words, and pages soonest first", async () => {
    const mine = `&search=${encodeURIComponent(TAG)}`;
    expect(await listed("local:admin", mine)).toEqual([ours, theirs]);
    expect(await listed("local:admin", `${mine}&status=setup`)).toEqual([ours, theirs]);
    expect(await listed("local:admin", `${mine}&status=closed`)).toEqual([]);
    const pm = await suite.userId("local:pm");
    expect(await listed("local:admin", `${mine}&leadUserId=${pm}`)).toEqual([ours]);
    const { destination, account } = (await get("local:admin", `/${ours}`)).body.data;
    // One client's, for the client's own page (D-344).
    expect(await listed("local:admin", `&accountId=${account.id}`)).toContain(ours);
    expect(await listed("local:admin", `&accountId=${suite.otherAccountId}`)).not.toContain(ours);
    expect(destination.name).toBe("Jaipur");
    expect(await listed("local:admin", `${mine}&destinationId=${destination.id}`)).toEqual([ours]);
    // A wedding over New Year is in both months; one in November is in neither.
    for (const month of [`${YEAR}-12`, `${YEAR + 1}-01`]) {
      expect(await listed("local:admin", `${mine}&month=${month}`)).toEqual([theirs]);
    }
    const first = await get("local:admin", `?limit=1${mine}`);
    expect(first.body.data.items).toHaveLength(1);
    const next = await get("local:admin", `?limit=1${mine}&cursor=${first.body.data.nextCursor}`);
    expect(next.body.data.items.map((item: { id: string }) => item.id)).toEqual([theirs]);
    expect(next.body.data.nextCursor).toBeNull();
  });

  it("shows what is to come, what is closing and what is over, and counts each (TW-30)", async () => {
    const mine = `&search=${encodeURIComponent(TAG)}`;
    const counts = async (subject: string) => (await get(subject, "/counts")).body.data;
    const setStatus = (id: string, status: "setup" | "closure" | "closed") =>
      suite.prisma.weddingProject.update({ where: { id }, data: { status } });
    const before = await counts("local:admin");
    await setStatus(ours, "closed");
    await setStatus(theirs, "closure");
    expect(await listed("local:admin", `${mine}&view=coming_up`)).toEqual([]);
    expect(await listed("local:admin", `${mine}&view=closing`)).toEqual([theirs]);
    const after = await counts("local:admin");
    expect(after).toEqual({
      comingUp: before.comingUp - 2,
      mine: before.mine - 1, // Theirs is the one the Super Admin runs.
      closing: before.closing + 1,
      finished: before.finished + 1,
    });
    await setStatus(theirs, "closed");
    // Over: the latest first. A Project Manager's counts, like their list, are of their own weddings.
    expect(await listed("local:admin", `${mine}&view=finished`)).toEqual([theirs, ours]);
    expect((await counts("local:pm")).finished).toBe(
      (await listed("local:pm", "&view=finished")).length,
    );
    await setStatus(ours, "setup");
    await setStatus(theirs, "setup");
    expect(await counts("local:admin")).toEqual(before);
    expect((await get("local:client", "/counts")).status).toBe(404);
  });

  it("finds a wedding by its place too", async () => {
    const found = await listed("local:admin", "&search=jaip");
    expect(found).toContain(ours);
    expect(found).not.toContain(theirs);
  });

  it("shows the internal notes only to those who read them, and says nothing of them to the rest", async () => {
    const internalNotes = "Family prefers calls after 7 pm";
    expect((await patch("local:pm", ours, { internalNotes })).status).toBe(200);
    for (const subject of ["local:admin", "local:pm", "local:fa"]) {
      expect((await get(subject, `/${ours}`)).body.data.internalNotes).toBe(internalNotes);
    }
    for (const subject of ["local:sm", "local:ht"]) {
      const { data } = (await get(subject, `/${ours}`)).body;
      expect(data).not.toHaveProperty("internalNotes");
      expect(JSON.stringify(data)).not.toContain("after 7 pm");
    }
    expect(JSON.stringify((await get("local:sm", "?limit=100")).body)).not.toContain("after 7 pm");
  });

  it("changes only what is sent, and records what changed", async () => {
    const res = await patch("local:pm", ours, {
      name: `${TAG} Ours, renamed`,
      guestEstimate: 350,
      dateFrom: `${YEAR}-11-20`, // as it was: no change to record
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ guestEstimate: 350, dateTo: `${YEAR}-11-22` });
    const audited = await suite.prisma.auditEvent.findFirstOrThrow({
      where: { entityType: "wedding_project", entityId: ours },
      orderBy: { occurredAt: "desc" },
    });
    expect(audited).toMatchObject({ action: "update", projectId: ours });
    expect(audited.beforeJson).toEqual({ name: `${TAG} Ours`, guestEstimate: null });
    expect(audited.afterJson).toEqual({ name: `${TAG} Ours, renamed`, guestEstimate: 350 });
  });

  it("refuses an edit that does not hold, and one to what is fixed", async () => {
    // One day is sent; it is held against the other as stored.
    const early = await patch("local:admin", ours, { dateTo: `${YEAR}-11-01` });
    expect(early.body.error.details[0].path).toBe("dateTo");
    const late = await patch("local:admin", ours, { dateFrom: `${YEAR}-12-01` });
    expect(late.body.error.details[0].path).toBe("dateFrom");
    const past = await patch("local:admin", ours, { dateFrom: "2020-01-01", dateTo: "2020-01-02" });
    expect(past.body.error.details[0].path).toBe("dateTo");
    for (const body of [{}, { status: "live" }, { accountId: suite.otherAccountId }]) {
      expect((await patch("local:admin", ours, body)).status).toBe(400);
    }
    expect((await patch("local:sm", ours, { guestEstimate: 1 })).status).toBe(403);
  });

  it("hands the lead over, and keeps whoever led it on the team", async () => {
    const admin = await suite.userId("local:admin");
    const pm = await suite.userId("local:pm");
    const sales = await suite.userId("local:sm");
    expect((await patch("local:pm", ours, { projectLeadUserId: sales })).status).toBe(400);
    const res = await patch("local:pm", ours, { projectLeadUserId: admin });
    expect(res.body.data.projectLead).toEqual({ id: admin, name: "Asha Admin" });
    const team = await suite.prisma.projectMember.findMany({
      where: { projectId: ours },
      select: { userId: true, projectRole: true },
      orderBy: { projectRole: "asc" },
    });
    expect(team).toEqual([
      { userId: admin, projectRole: "project_lead" },
      { userId: pm, projectRole: "staff" },
    ]);
    expect((await patch("local:pm", ours, { projectLeadUserId: pm })).status).toBe(200);
  });

  it("tells whoever is given a wedding to run, and no one who took it themselves (AC-06.1)", async () => {
    const pm = await suite.userId("local:pm");
    const admin = await suite.userId("local:admin");
    const told = (recipientId: string, entityId: string) =>
      suite.prisma.notification.count({
        where: { recipientId, entityId, templateKey: "wedding.lead_given", channel: "in_app" },
      });
    // Made by the Super Admin: one for the Project Manager, one they kept.
    const [before, kept] = [await told(pm, ours), await told(admin, theirs)];
    expect(before).toBeGreaterThan(0);
    expect(kept).toBe(0);
    await patch("local:admin", ours, { guestEstimate: 351 });
    expect(await told(pm, ours)).toBe(before);
    const asked = await told(admin, ours);
    await patch("local:pm", ours, { projectLeadUserId: admin });
    expect(await told(admin, ours)).toBe(asked + 1);
    await patch("local:pm", ours, { projectLeadUserId: pm });
    expect(await told(pm, ours)).toBe(before);
  });

  it("takes the client's agreement as its main one, and refuses another client's", async () => {
    const agreement = await suite.agreement(suite.accountId);
    const theirAgreement = await suite.agreement(suite.otherAccountId);
    const set = (id: string | null) => patch("local:pm", ours, { primaryServiceAgreementId: id });
    expect((await set(theirAgreement)).status).toBe(400);
    expect((await set(agreement)).body.data.primaryServiceAgreementId).toBe(agreement);
    const row = await suite.prisma.serviceAgreement.findUniqueOrThrow({ where: { id: agreement } });
    expect(row.projectId).toBe(ours);
    expect((await set(null)).body.data.primaryServiceAgreementId).toBeNull();
    expect((await set(agreement)).status).toBe(200);
  });

  it("no longer changes once it is closed", async () => {
    const closing = { where: { id: theirs } };
    await suite.prisma.weddingProject.update({ ...closing, data: { status: "closed" } });
    const res = await patch("local:admin", theirs, { name: "Reopened" });
    expect(res.status).toBe(409);
    await suite.prisma.weddingProject.update({ ...closing, data: { status: "setup" } });
  });

  it("shows a Project Manager their weddings' hotel enquiries, and no one else's", async () => {
    const enquiries = "/consultancy-admin/enquiries";
    const linked = await suite.enquiry(suite.accountId, "lake-pavilion-udaipur");
    const loose = await suite.enquiry(suite.otherAccountId, "lake-pavilion-udaipur");
    await suite.prisma.hotelEnquiry.update({ where: { id: linked }, data: { projectId: ours } });
    const queue = await suite.call("local:pm", "get", `${enquiries}?limit=100`);
    expect(queue.body.data.items.map((item: { id: string }) => item.id)).toEqual([linked]);
    const counts = await suite.call("local:pm", "get", `${enquiries}/pipeline`);
    expect(counts.body.data.stages.new).toBe(1);
    // Their home page counts the same one, not every client's.
    const home = await suite.call("local:pm", "get", "/dashboard");
    expect(home.body.data.enquiries).toEqual({ waiting: 1, hotelReplied: 0 });
    expect((await suite.call("local:pm", "get", `${enquiries}/${linked}`)).status).toBe(200);
    expect((await suite.call("local:pm", "get", `${enquiries}/${loose}`)).status).toBe(404);
    // Asking for another wedding's by its id never widens what the caller reaches.
    await suite.prisma.hotelEnquiry.update({ where: { id: loose }, data: { projectId: theirs } });
    const of = async (subject: string, projectId: string) => {
      const res = await suite.call(subject, "get", `${enquiries}?projectId=${projectId}`);
      return res.body.data.items.map((item: { id: string }) => item.id) as string[];
    };
    expect(await of("local:pm", ours)).toEqual([linked]);
    expect(await of("local:pm", theirs)).toEqual([]);
    expect(await of("local:admin", theirs)).toEqual([loose]);
  });

  it("does not exist while the switch is off, for anyone", async () => {
    const shown = async () => {
      const me = await suite.call("local:pm", "get", "/me");
      const preferences = await suite.call("local:pm", "get", "/me/notification-preferences");
      const topics = preferences.body.data.topics.map((item: { topic: string }) => item.topic);
      return { features: me.body.data.features, isTopic: topics.includes("weddings") };
    };
    expect(await shown()).toEqual({ features: ["weddings"], isTopic: true });
    await suite.switchTo(false);
    expect(await shown()).toEqual({ features: [], isTopic: false });
    const create = await suite.call("local:admin", "post", WEDDINGS, await suite.minimal("Off"));
    const answers = [
      create,
      await get("local:admin"),
      await get("local:admin", `/${ours}`),
      await get("local:admin", "/counts"),
      await get("local:admin", "/setup/leads"),
      await patch("local:admin", ours, { guestEstimate: 1 }),
    ];
    expect(answers.map((res) => res.status)).toEqual([404, 404, 404, 404, 404, 404]);
    await suite.switchTo(true);
    expect((await get("local:admin", `/${ours}`)).status).toBe(200);
  });
});
