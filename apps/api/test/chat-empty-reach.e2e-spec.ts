import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const BASE = "/chat/conversations";
/** Fixtures share these prefixes, so cleanup is self-contained. */
const EMAIL_PREFIX = "e2e-chat-reach";
const ACCOUNT = "E2E-Chat-Reach";
const NO_CHAT_ROLE = "custom_no_chat_e2e";
/** The roles whose chat rights cover only their own weddings (permission-matrix §5.9 row 259). */
const WEDDING_ROLES = [
  "project_manager",
  "creative",
  "vendor_coordinator",
  "rsvp_team",
  "hospitality",
] as const;

/**
 * Live chat for staff on no wedding: a role that reads its weddings' chats has an empty inbox until
 * someone puts the person on a wedding, not an error. One conversation out of reach stays absent, and
 * so does the whole inbox for a role with no chat permission.
 */
describe("Live chat for staff who reach no conversation (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  let conversationId = "";

  const subjectOf = (role: string) => `local:${EMAIL_PREFIX}-${role}`;

  async function removeFixtures(): Promise<void> {
    const conversations = { account: { name: ACCOUNT } };
    await prisma.message.deleteMany({ where: { conversation: conversations } });
    await prisma.conversation.deleteMany({ where: conversations });
    await prisma.clientAccount.deleteMany({ where: { name: ACCOUNT } });
    const users = { email: { startsWith: EMAIL_PREFIX } };
    await prisma.session.deleteMany({ where: { user: users } });
    await prisma.userRole.deleteMany({ where: { user: users } });
    await prisma.user.deleteMany({ where: users });
    await prisma.roleGrant.deleteMany({ where: { role: { roleKey: NO_CHAT_ROLE } } });
    await prisma.role.deleteMany({ where: { roleKey: NO_CHAT_ROLE } });
  }

  /** A member of staff with this role and no wedding. */
  async function provision(roleKey: string): Promise<void> {
    const role = await prisma.role.findUniqueOrThrow({ where: { roleKey }, select: { id: true } });
    const user = await prisma.user.create({
      data: {
        userType: "staff",
        name: `Staff ${roleKey}`,
        email: `${EMAIL_PREFIX}-${roleKey}@example.com`,
        status: "active",
        identitySubject: subjectOf(roleKey),
      },
      select: { id: true },
    });
    await prisma.userRole.create({ data: { userId: user.id, roleId: role.id } });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    for (const role of WEDDING_ROLES) await provision(role);
    const capability = await prisma.grantableCapability.findUniqueOrThrow({
      where: { capabilityKey: "admin.configurations.update:all" },
      select: { id: true },
    });
    const role = await prisma.role.create({
      data: { roleKey: NO_CHAT_ROLE, name: "No chat", isSystem: false },
      select: { id: true },
    });
    await prisma.roleGrant.create({
      data: { roleId: role.id, grantableCapabilityId: capability.id },
    });
    await provision(NO_CHAT_ROLE);
    // A client's unanswered message, so an empty inbox is the reach at work and not an empty table.
    const account = await prisma.clientAccount.create({
      data: { name: ACCOUNT, status: "active" },
      select: { id: true },
    });
    const conversation = await prisma.conversation.create({
      data: {
        accountId: account.id,
        topic: "general",
        subject: "Our dates",
        status: "open",
        messages: { create: { senderType: "client", body: "Is March free?" } },
      },
      select: { id: true },
    });
    conversationId = conversation.id;
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const get = async (role: string, path: string, status: number) =>
    request(app.getHttpServer())
      .get(path)
      .set("authorization", `Bearer ${await mint(subjectOf(role))}`)
      .expect(status);

  it.each(WEDDING_ROLES)(
    "gives %s on no wedding an empty inbox and nothing unread",
    async (role) => {
      for (const query of ["", "?status=open", "?status=all&assignee=me"]) {
        const list = await get(role, `${BASE}${query}`, 200);
        expect(list.body.data).toEqual({ items: [], nextCursor: null });
      }
      const unread = await get(role, `${BASE}/unread`, 200);
      expect(unread.body.data).toEqual({ conversations: 0, messages: 0 });
      const settings = await get(role, "/chat/console", 200);
      expect(settings.body.data.unassignedAlertMinutes).toBeGreaterThan(0);
    },
  );

  it("keeps one conversation they may not see absent, to read or to answer", async () => {
    await get("vendor_coordinator", `${BASE}/${conversationId}`, 404);
    await get("vendor_coordinator", `${BASE}/${conversationId}/messages`, 404);
    await get("vendor_coordinator", `${BASE}/${conversationId}/context`, 404);
    await request(app.getHttpServer())
      .post(`${BASE}/${conversationId}/messages`)
      .set("authorization", `Bearer ${await mint(subjectOf("project_manager"))}`)
      .send({ body: "Hello" })
      .expect(404);
  });

  it("keeps the whole inbox absent for a role with no chat permission", async () => {
    await get(NO_CHAT_ROLE, BASE, 404);
    await get(NO_CHAT_ROLE, `${BASE}/unread`, 404);
    await get(NO_CHAT_ROLE, "/chat/console", 404);
  });
});
