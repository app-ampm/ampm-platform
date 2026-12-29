import { randomBytes, randomUUID } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { issueInviteToken } from "../src/identity/auth-token.service.js";
import { stepAt, totpAt } from "../src/identity/totp.js";
import { StaffAlertRecipients } from "../src/modules/admin/notification/staff-alert-recipients.js";
import { startApi } from "./start-api.js";

/** The env this suite swaps to AMPM's own sign-in for its run, restored afterwards. */
const SWAPPED = ["IDENTITY_PROVIDER", "AUTH_TOKEN_SECRET", "AUTH_ENCRYPTION_KEY"] as const;
const DOMAIN = "@team-changes-e2e.example";

/**
 * What a Super Admin changes of a colleague under AMPM's own sign-in, the one production runs (D-447): giving a role, a new
 * sign-in email, turning an account back on and resetting a sign-in each take the code of their authenticator app, once,
 * and every Super Admin hears when it is about one of them.
 */
describe("Changes of roles and sign-ins take the code (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let admin: { id: string; bearer: string; secret: string };
  let ipSeq = 0;
  const saved = new Map<string, string | undefined>();

  beforeAll(async () => {
    for (const key of SWAPPED) saved.set(key, process.env[key]);
    process.env["IDENTITY_PROVIDER"] = "ampm";
    // Generated per run, so no secret-like literal sits in the repository.
    process.env["AUTH_TOKEN_SECRET"] = randomBytes(32).toString("hex");
    process.env["AUTH_ENCRYPTION_KEY"] = randomBytes(32).toString("base64");
    ({ app } = await startApi());
    app.set("trust proxy", true);
    prisma = app.get(PrismaService);
    admin = await superAdmin();
  });

  afterAll(async () => {
    // Nobody made here stays a Super Admin, which other suites count.
    await prisma.userRole.deleteMany({ where: { user: { email: { endsWith: DOMAIN } } } });
    await app.close();
    for (const [key, value] of saved) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  const send = (method: "post" | "patch", path: string, body: object, bearer?: string) => {
    const call = request(app.getHttpServer())
      [method](path)
      .set("X-Forwarded-For", `10.47.0.${++ipSeq}`)
      .send(body);
    return bearer ? call.set("authorization", `Bearer ${bearer}`) : call;
  };
  const roleId = async (roleKey: string) =>
    (await prisma.role.findFirstOrThrow({ where: { roleKey }, select: { id: true } })).id;

  async function person(status: "invited" | "active" | "disabled", roleKey?: string) {
    const roles = roleKey ? { create: { roleId: await roleId(roleKey) } } : undefined;
    const email = `${randomUUID()}${DOMAIN}`;
    const passwordHash = status === "invited" ? null : "set";
    const data = { userType: "staff", name: "Asha Staff", email, status, passwordHash } as const;
    return prisma.user.create({ data: { ...data, ...(roles ? { roles } : {}) } });
  }

  /** Somebody who set up their own sign-in through the real routes, with the secret in their app. */
  async function superAdmin() {
    const { id } = await person("invited", "super_admin");
    const token = await prisma.$transaction((tx) => issueInviteToken(tx, id));
    const password = randomBytes(12).toString("hex");
    const set = await send("post", "/auth/activation/password", { token, password });
    const secret: string = set.body.data.enrolment.secret;
    const code = totpAt(secret, stepAt(new Date()));
    const confirmed = await send("post", "/auth/activation/confirm", { token, code });
    expect(confirmed.status).toBe(200);
    return { id, secret, bearer: confirmed.body.data.accessToken as string };
  }

  /** A code nobody used yet; the step kept from the one before is cleared rather than waited out. */
  async function freshCode(): Promise<string> {
    await prisma.user.update({ where: { id: admin.id }, data: { totpLastStep: null } });
    return totpAt(admin.secret, stepAt(new Date()));
  }
  const noticesOf = (entityId: string) =>
    prisma.notification.findMany({
      where: { entityId, templateKey: { startsWith: "system.super_admin" } },
      select: { templateKey: true, channel: true, recipientId: true },
    });

  /** Refused with no code and with a wrong one, done with a right one, which then does nothing more. */
  async function takesTheCode(ask: (code?: string) => ReturnType<typeof send>, again = ask) {
    const field = expect.objectContaining({ path: "code" });
    const none = await ask();
    expect(none.status).toBe(400);
    expect(none.body.error.details).toEqual([field]);
    const right = await freshCode();
    const wrong = String((Number(right) + 1) % 1_000_000).padStart(6, "0");
    expect((await ask(wrong)).status).toBe(400);
    const done = await ask(right);
    expect(done.status, JSON.stringify(done.body)).toBeLessThan(300);
    const used = await again(right);
    expect(used.status).toBe(400);
    expect(used.body.error.details).toEqual([field]);
  }

  /** Every active Super Admin, in the app and by email, and nobody else. */
  async function expectAllTold(entityId: string, templateKey: string) {
    const admins = (await app.get(StaffAlertRecipients).ids(["SA"])).toSorted();
    expect(admins).toContain(admin.id);
    const told = (await noticesOf(entityId)).filter((one) => one.templateKey === templateKey);
    for (const channel of ["in_app", "email"]) {
      const whom = told.filter((one) => one.channel === channel).map((one) => one.recipientId);
      expect(whom.toSorted(), channel).toEqual(admins);
    }
  }

  it("gives a role on the code, and tells every Super Admin of a new one", async () => {
    const colleague = await person("invited");
    const other = await person("invited");
    const body = { roleId: await roleId("super_admin") };
    const give = (id: string) => (code?: string) =>
      send(
        "post",
        `/admin/users/${id}/roles`,
        { ...body, ...(code ? { code } : {}) },
        admin.bearer,
      );
    await takesTheCode(give(colleague.id), give(other.id));
    expect(await prisma.userRole.count({ where: { userId: colleague.id } })).toBe(1);
    expect(await prisma.userRole.count({ where: { userId: other.id } })).toBe(0);
    await expectAllTold(colleague.id, "system.super_admin_added");
  });

  it("asks for it whichever role is given, and tells nobody of the others", async () => {
    const colleague = await person("active");
    const body = { roleId: await roleId("finance") };
    const path = `/admin/users/${colleague.id}/roles`;
    expect((await send("post", path, body, admin.bearer)).status).toBe(400);
    const given = await send("post", path, { ...body, code: await freshCode() }, admin.bearer);
    expect(given.status).toBe(201);
    expect(await noticesOf(colleague.id)).toEqual([]);
  });

  it("changes a sign-in email on the code, and a name or a phone without one", async () => {
    const colleague = await person("active", "super_admin");
    const path = `/admin/staff-users/${colleague.id}`;
    expect((await send("patch", path, { name: "Asha Rao" }, admin.bearer)).status).toBe(200);
    const ask = (local: string) => (code?: string) =>
      send("patch", path, { email: `${local}${DOMAIN}`, ...(code ? { code } : {}) }, admin.bearer);
    const [first, second] = [randomUUID(), randomUUID()];
    await takesTheCode(ask(first), ask(second));
    const now = await prisma.user.findUniqueOrThrow({ where: { id: colleague.id } });
    expect(now.email).toBe(`${first}${DOMAIN}`);
    await expectAllTold(colleague.id, "system.super_admin_sign_in");
  });

  it("turns an account back on with the code, and off without one", async () => {
    const colleague = await person("disabled", "super_admin");
    const other = await person("disabled");
    const turn = (id: string, status: string) => (code?: string) =>
      send(
        "patch",
        `/admin/staff-users/${id}/status`,
        { status, ...(code ? { code } : {}) },
        admin.bearer,
      );
    await takesTheCode(turn(colleague.id, "active"), turn(other.id, "active"));
    await expectAllTold(colleague.id, "system.super_admin_added");
    expect((await turn(colleague.id, "disabled")()).status).toBe(200);
  });

  it("resets a sign-in on the code, asking for it even of a request without a body", async () => {
    const colleague = await person("active", "super_admin");
    const other = await person("active");
    const reset = (id: string) => (code?: string) =>
      send(
        "post",
        `/admin/staff-users/${id}/reset-authenticator`,
        code ? { code } : {},
        admin.bearer,
      );
    const bare = await request(app.getHttpServer())
      .post(`/admin/staff-users/${other.id}/reset-authenticator`)
      .set("authorization", `Bearer ${admin.bearer}`);
    expect(bare.status).toBe(400);
    await takesTheCode(reset(colleague.id), reset(other.id));
    expect((await prisma.user.findUniqueOrThrow({ where: { id: other.id } })).status).toBe(
      "active",
    );
    await expectAllTold(colleague.id, "system.super_admin_sign_in");
  });
});
