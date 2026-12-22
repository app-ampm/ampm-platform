import { randomInt } from "node:crypto";

import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { clientInvitations } from "./client-invitations.js";
import { type Family, startWeddings, WEDDINGS, type WeddingsSuite } from "./weddings-suite.js";

// Activation answers with its one-time code, so the suite can open an invitation as production does (D-147).
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

const TAG = "E2E-WedPeople";
const NOTHING = { savedHotelIds: [], enquiryIds: [], serviceAgreementIds: [] };
const NOBODY = "0192f3a0-7d3e-7b1a-9c2f-0000000000ff";
const freshPhone = () => `+919${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`;

/**
 * The people on a wedding (TW-33, D-309): who may put someone on its team or make them the family's
 * representative, how each comes to reach it, and that taking them off ends that on their next request
 * (AC-06.5).
 */
describe("People on a wedding (e2e)", () => {
  let suite: WeddingsSuite;
  /** The client's own sign-in: the first of its people to have one. */
  let main: Family;
  let invitations: ReturnType<typeof clientInvitations>;

  beforeAll(async () => {
    suite = await startWeddings(TAG);
    invitations = clientInvitations(suite.app);
    main = await suite.family("main");
  });
  afterAll(async () => suite.close());

  beforeEach(() => invitations.watch());
  afterEach(() => vi.restoreAllMocks());

  const emailOf = (name: string) => `${TAG.toLowerCase()}-${name}@example.com`;

  /** A wedding of the suite's client, run by the Project Manager unless told otherwise. */
  async function wedding(name: string, extra: object = {}): Promise<string> {
    const body = await suite.minimal(name, { link: NOTHING, ...extra });
    const res = await suite.call("local:admin", "post", WEDDINGS, body);
    expect(res.status).toBe(201);
    return res.body.data.projectId as string;
  }

  type Method = Parameters<WeddingsSuite["call"]>[1];
  const people = (subject: string, method: Method, id: string, path: string, body?: object) =>
    suite.call(subject, method, `${WEDDINGS}/${id}/${path}`, body);
  const openWedding = async (subject: string, id: string) =>
    (await suite.call(subject, "get", `${WEDDINGS}/${id}`)).status;
  const ownWeddings = (subject: string) => suite.call(subject, "get", "/projects/weddings");

  const someone = (name: string, clientSide: "bride" | "groom", extra: object = {}) => ({
    kind: "new",
    clientSide,
    name: `${TAG} ${name}`,
    relation: "Groom",
    email: emailOf(name),
    phone: freshPhone(),
    ...extra,
  });
  const contactId = async (userId: string) =>
    (await suite.prisma.accountContact.findFirstOrThrow({ where: { userId } })).id;

  const audits = async (projectId: string) =>
    (
      await suite.prisma.auditEvent.findMany({
        where: { projectId, entityType: "project_member" },
        orderBy: { occurredAt: "asc" },
        select: { action: true, afterJson: true },
      })
    ).map(({ action, afterJson }) => ({ action, after: afterJson }));
  const wasTold = (recipientId: string, entityId: string, templateKey: string) =>
    suite.prisma.notification.count({
      where: { recipientId, entityId, templateKey, channel: "in_app" },
    });

  const as = (bearer: string, path: string) =>
    request(suite.app.getHttpServer()).get(path).set("authorization", `Bearer ${bearer}`);

  describe("the team", () => {
    it("opens the wedding to whoever joins, and closes it on their next request", async () => {
      const id = await wedding("Team");
      const creative = await suite.userId("local:cd");
      expect(await openWedding("local:cd", id)).toBe(404);

      const options = await people("local:pm", "get", id, "team/options");
      const ids = (options.body.data.items as { id: string }[]).map((person) => person.id);
      expect(ids).toContain(creative);
      expect(ids).not.toContain(await suite.userId("local:pm"));
      expect(ids).not.toContain(main.userId);

      const added = await people("local:pm", "post", id, "team", { userId: creative });
      expect(added.status).toBe(201);
      expect(added.body.data.items).toMatchObject([
        { userId: await suite.userId("local:pm"), isLead: true, seesEveryWedding: false },
        { userId: creative, isLead: false, canLead: false, seesEveryWedding: false },
      ]);
      expect(added.body.data.items[1].roleNames).toEqual([expect.any(String)]);
      expect(await openWedding("local:cd", id)).toBe(200);
      expect(await wasTold(creative, id, "wedding.team_joined")).toBe(1);
      expect((await people("local:pm", "post", id, "team", { userId: creative })).status).toBe(409);

      const removed = await people("local:pm", "delete", id, `team/${creative}`);
      expect(removed.status).toBe(200);
      expect(removed.body.data.items).toHaveLength(1);
      expect(await openWedding("local:cd", id)).toBe(404);
      expect((await suite.call("local:cd", "get", "/me")).status).toBe(200);
      expect((await audits(id)).map(({ action }) => action)).toEqual(["create", "delete"]);

      // Back on the team, on the same row.
      expect((await people("local:pm", "post", id, "team", { userId: creative })).status).toBe(201);
      expect(await openWedding("local:cd", id)).toBe(200);
      const where = { projectId: id, userId: creative };
      expect(await suite.prisma.projectMember.count({ where })).toBe(1);
    });

    it("keeps whoever runs it, until it is given to someone else", async () => {
      const id = await wedding("Lead");
      const pm = await suite.userId("local:pm");
      const refused = await people("local:admin", "delete", id, `team/${pm}`);
      expect(refused.status).toBe(409);
      expect(refused.body.error.message).toMatch(/runs this wedding/);

      const lead = { projectLeadUserId: await suite.userId("local:admin") };
      expect((await suite.call("local:admin", "patch", `${WEDDINGS}/${id}`, lead)).status).toBe(
        200,
      );
      const team = (await people("local:pm", "get", id, "team")).body.data.items;
      expect(team).toMatchObject([
        { userId: lead.projectLeadUserId, isLead: true, seesEveryWedding: true },
        { userId: pm, isLead: false, canLead: true },
      ]);
      expect((await people("local:admin", "delete", id, `team/${pm}`)).status).toBe(200);
      expect(await openWedding("local:pm", id)).toBe(404);
    });

    it("takes only someone at AMPM, and nobody once the wedding is closed", async () => {
      const id = await wedding("Refusals");
      for (const userId of [main.userId, NOBODY]) {
        const refused = await people("local:pm", "post", id, "team", { userId });
        expect(refused.status).toBe(400);
        expect(refused.body.error.details).toMatchObject([{ path: "userId" }]);
      }
      expect((await people("local:pm", "delete", id, `team/${NOBODY}`)).status).toBe(404);
      await suite.prisma.weddingProject.update({ where: { id }, data: { status: "closed" } });
      const creative = { userId: await suite.userId("local:cd") };
      expect((await people("local:pm", "post", id, "team", creative)).status).toBe(409);
      const late = await people("local:pm", "post", id, "family", someone("late", "groom"));
      expect(late.status).toBe(409);
    });
  });

  describe("the family", () => {
    it("opens the wedding at once to one who signs in already, and tells them", async () => {
      const id = await wedding("Main");
      const contact = await contactId(main.userId);
      const options = await people("local:pm", "get", id, "family/options");
      expect(options.body.data.items).toContainEqual(
        expect.objectContaining({ contactId: contact, signIn: "active" }),
      );
      const body = { kind: "contact", contactId: contact, clientSide: "bride" };
      const added = await people("local:pm", "post", id, "family", body);
      expect(added.status).toBe(201);
      expect(added.body.data).toMatchObject({
        invitation: "not_needed",
        items: [{ userId: main.userId, clientSide: "bride", status: "active", keepsSignIn: true }],
      });
      expect((await ownWeddings(main.subject)).body.data.items).toMatchObject([{ id }]);
      expect(await wasTold(main.userId, id, "wedding.family_joined")).toBe(1);
      const mine = { projectId: id, canApprove: true, canViewFinance: true };
      expect((await suite.call(main.subject, "get", "/me")).body.data.memberships).toEqual([
        expect.objectContaining(mine),
      ]);

      // One a side, and nobody twice.
      const second = await people("local:pm", "post", id, "family", someone("second", "bride"));
      expect(second.status).toBe(409);
      const twice = { ...body, clientSide: "groom" };
      expect((await people("local:pm", "post", id, "family", twice)).status).toBe(409);

      // Taken off, the client keeps the sign-in that is their own (AC-06.5: 404 on the next request).
      const removed = await people("local:pm", "delete", id, `family/${main.userId}`);
      expect(removed.body.data).toEqual({ items: [] });
      expect((await ownWeddings(main.subject)).status).toBe(404);
      expect((await suite.call(main.subject, "get", "/me")).status).toBe(200);
      expect(await audits(id)).toMatchObject([
        { action: "create", after: { clientSide: "bride", status: "active" } },
        { action: "delete", after: { endsSignIn: false } },
      ]);
    });

    it("invites someone new, who has the wedding from their first sign-in", async () => {
      const id = await wedding("New");
      const groom = someone("new-groom", "groom", { relation: "Father of the groom" });
      const invited = await people("local:pm", "post", id, "family", groom);
      expect(invited.status).toBe(201);
      expect(invited.body.data).toMatchObject({
        invitation: "sent",
        items: [{ relation: "Father of the groom", status: "invited", keepsSignIn: false }],
      });
      const { userId } = invited.body.data.items[0] as { userId: string };
      const contact = await suite.prisma.accountContact.findFirstOrThrow({ where: { userId } });
      expect(contact).toMatchObject({ accountId: suite.accountId, phone: groom.phone });

      // The first invitation stops working once another is sent.
      const first = await invitations.latestTo(groom.email);
      invitations.forget();
      const again = await people("local:pm", "post", id, `family/${userId}/invite-again`);
      expect(again.body.data.invitation).toBe("sent");
      const second = await invitations.latestTo(groom.email);
      expect(
        (await invitations.post("/auth/activation/client/code", { token: first })).status,
      ).toBe(401);

      const bearer = await invitations.accept(second);
      expect((await as(bearer, "/projects/weddings")).body.data.items).toMatchObject([{ id }]);
      const me = (await as(bearer, "/me")).body.data;
      expect(me.memberships).toMatchObject([{ projectId: id, canApprove: true }]);
      const repeat = await people("local:pm", "post", id, `family/${userId}/invite-again`);
      expect(repeat.status).toBe(409);

      // Taken off, a sign-in made for the wedding ends with it; they stay one of the client's people.
      expect((await people("local:pm", "delete", id, `family/${userId}`)).status).toBe(200);
      expect((await as(bearer, "/projects/weddings")).status).toBe(401);
      const left = await suite.prisma.accountContact.findUniqueOrThrow({
        where: { id: contact.id },
      });
      expect(left).toMatchObject({ userId: null, deletedAt: null, email: groom.email });
      expect((await audits(id)).map(({ action, after }) => [action, after])).toEqual([
        ["create", expect.objectContaining({ status: "invited" })],
        ["update", { invitedAgain: true }],
        ["update", { status: "active" }],
        ["delete", { endsSignIn: true }],
      ]);

      // And they can be asked again, with the same email and mobile.
      invitations.forget();
      const back = { kind: "contact", contactId: contact.id, clientSide: "groom" };
      const returned = await people("local:pm", "post", id, "family", back);
      expect(returned.body.data).toMatchObject({ invitation: "sent" });
      const token = await invitations.latestTo(groom.email);
      const preview = await invitations.post("/auth/activation/preview", { token });
      expect(preview.body.data).toMatchObject({ userType: "client" });
    });

    it("stops an unopened invitation when the person is taken off", async () => {
      const id = await wedding("Unopened");
      const body = someone("unopened", "bride");
      const invited = await people("local:pm", "post", id, "family", body);
      const { userId } = invited.body.data.items[0] as { userId: string };
      const token = await invitations.latestTo(body.email);
      expect((await people("local:pm", "delete", id, `family/${userId}`)).status).toBe(200);
      expect((await invitations.post("/auth/activation/client/code", { token })).status).toBe(401);
    });

    it("keeps a sign-in that another wedding still needs", async () => {
      const [one, two] = [await wedding("One"), await wedding("Two")];
      const both = await suite.family("both", one, two);
      const { items } = (await people("local:pm", "get", one, "family")).body.data;
      expect(items).toMatchObject([{ userId: both.userId, keepsSignIn: true }]);
      expect((await people("local:pm", "delete", one, `family/${both.userId}`)).status).toBe(200);
      expect((await ownWeddings(both.subject)).body.data.items).toMatchObject([{ id: two }]);
      expect((await people("local:pm", "delete", two, `family/${both.userId}`)).status).toBe(200);
      expect((await ownWeddings(both.subject)).status).toBe(401);
    });

    it("says beside each field why an invitation cannot work, and makes nothing", async () => {
      const id = await wedding("Faults");
      const taken = freshPhone();
      await suite.prisma.user.update({ where: { id: main.userId }, data: { phone: taken } });
      const faults = async (body: object) => {
        const res = await people("local:pm", "post", id, "family", body);
        expect(res.status).toBe(400);
        return (res.body.error.details as { path: string }[]).map(({ path }) => path);
      };
      const staffEmail = { email: "admin@example.com", phone: taken };
      expect(await faults(someone("clash", "bride", staffEmail))).toEqual(["email", "phone"]);
      const data = { accountId: suite.accountId, name: `${TAG} Aunt`, relation: "Aunt" };
      const aunt = await suite.prisma.accountContact.create({
        data: { ...data, email: emailOf("aunt") },
      });
      expect(await faults(someone("aunt", "bride"))).toEqual(["email"]);
      const ask = { kind: "contact", contactId: aunt.id, clientSide: "bride" };
      expect(await faults(ask)).toEqual(["phone"]);
      expect(await faults({ ...ask, contactId: NOBODY })).toEqual(["contactId"]);
      expect((await people("local:pm", "get", id, "family")).body.data.items).toEqual([]);
      expect(await suite.prisma.user.count({ where: { email: emailOf("aunt") } })).toBe(0);
      // With the mobile AMPM did not have, it works, and is kept.
      const phone = freshPhone();
      expect((await people("local:pm", "post", id, "family", { ...ask, phone })).status).toBe(201);
      const kept = await suite.prisma.accountContact.findUniqueOrThrow({ where: { id: aunt.id } });
      expect(kept.phone).toBe(phone);
    });
  });

  it("answers each role as the matrix grants it, and nobody while switched off", async () => {
    const id = await wedding("Roles");
    const theirs = await wedding("Not theirs", {
      projectLeadUserId: await suite.userId("local:admin"),
    });
    const creative = await suite.userId("local:cd");
    await people("local:pm", "post", id, "team", { userId: creative });
    const read = async (subject: string, on: string) => [
      (await people(subject, "get", on, "team")).status,
      (await people(subject, "get", on, "family")).status,
    ];
    expect(await read("local:admin", theirs)).toEqual([200, 200]);
    expect(await read("local:pm", theirs)).toEqual([404, 404]);
    expect(await read("local:cd", id)).toEqual([200, 404]);
    expect(await read("local:sm", theirs)).toEqual([404, 200]);
    expect(await read(main.subject, id)).toEqual([404, 404]);

    // Sales invites and never takes anyone off; the creative team changes nobody.
    const asked = await people("local:sm", "post", id, "family", someone("sales", "groom"));
    expect(asked.status).toBe(201);
    const { userId } = asked.body.data.items[0] as { userId: string };
    expect((await people("local:sm", "delete", id, `family/${userId}`)).status).toBe(403);
    expect((await people("local:cd", "delete", id, `team/${creative}`)).status).toBe(403);

    await suite.switchTo(false);
    expect(await read("local:admin", id)).toEqual([404, 404]);
    await suite.switchTo(true);
  });
});
