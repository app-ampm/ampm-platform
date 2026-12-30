import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import type { NotificationStatus } from "../src/generated/prisma/client.js";
import { startApi } from "./start-api.js";

/** Every fixture notice's template key starts with this, so cleanup finds them all. */
const TAG = "e2e.inbox.";

/**
 * The own inbox end to end (W2 slice 2a, D-209): staff, a client and the demo prospect each list their
 * own delivered and read in-app notices, count the unread ones, and mark one or all read. A queued or
 * failed row, an email, a security message and another person's notice are never in it, and reaching
 * another's notice is the 404 of a missing one.
 */
describe("Own notifications inbox (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  const users: Record<string, string> = {};

  async function notice(
    subject: string,
    key: string,
    status: NotificationStatus = "delivered",
    channel: "in_app" | "email" = "in_app",
  ): Promise<string> {
    const row = await prisma.notification.create({
      data: {
        recipientType: "user",
        recipientId: users[subject] ?? "",
        channel,
        templateKey: key.startsWith("auth.") ? key : `${TAG}${key}`,
        status,
      },
    });
    return row.id;
  }

  async function removeFixtures(): Promise<void> {
    await prisma.notification.deleteMany({
      where: {
        OR: [
          { templateKey: { startsWith: TAG } },
          { entityType: TAG },
          { templateKey: "auth.e2e-inbox", recipientId: { in: Object.values(users) } },
        ],
      },
    });
  }

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    for (const subject of ["local:pm", "local:cd", "local:client", "local:demo"]) {
      const user = await prisma.user.findFirstOrThrow({ where: { identitySubject: subject } });
      users[subject] = user.id;
    }
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());
  const as = async (subject: string) => `Bearer ${await mint(subject)}`;
  const listIds = async (subject: string): Promise<string[]> => {
    const res = await http()
      .get("/me/notifications?limit=100")
      .set("authorization", await as(subject))
      .expect(200);
    return (res.body.data.items as { id: string }[]).map((item) => item.id);
  };
  const unread = async (subject: string): Promise<number> => {
    const res = await http()
      .get("/me/notifications/unread-count")
      .set("authorization", await as(subject))
      .expect(200);
    return res.body.data.unread as number;
  };

  it("narrows to what is not seen yet, and to one kind", async () => {
    const client = users["local:client"] ?? "";
    const of = (templateKey: string, status: NotificationStatus) =>
      prisma.notification.create({
        data: {
          ...{ recipientType: "user", recipientId: client, channel: "in_app" },
          ...{ templateKey, status, entityType: TAG },
        },
        select: { id: true },
      });
    const [message, seen, plan] = [
      (await of("visit.confirmed", "delivered")).id,
      (await of("visit.confirmed", "read")).id,
      (await of("subscription.activated", "delivered")).id,
    ];
    const ids = async (query: string): Promise<string[]> => {
      const res = await http()
        .get(`/me/notifications?limit=100&${query}`)
        .set("authorization", await as("local:client"))
        .expect(200);
      const mine = new Set([message, seen, plan]);
      const items = res.body.data.items as { id: string }[];
      return items.map(({ id }) => id).filter((id) => mine.has(id));
    };
    expect(await ids("unread=true")).toEqual([plan, message]);
    expect(await ids("topic=requests")).toEqual([seen, message]);
    expect(await ids("topic=requests&unread=true")).toEqual([message]);
    expect(await ids("topic=plan")).toEqual([plan]);
    const bearer = await as("local:client");
    await http().get("/me/notifications?topic=no_such").set("authorization", bearer).expect(400);
  });

  it("needs a token", async () => {
    await http().get("/me/notifications").expect(401);
    await http().get("/me/notifications/unread-count").expect(401);
  });

  it("lists only the caller's own delivered and read in-app notices, for every principal", async () => {
    const shown = {
      pm: await notice("local:pm", "pm"),
      client: await notice("local:client", "client"),
      clientRead: await notice("local:client", "client-read", "read"),
      demo: await notice("local:demo", "demo"),
    };
    const hidden = [
      await notice("local:client", "queued", "queued"),
      await notice("local:client", "failed", "failed"),
      await notice("local:client", "email", "delivered", "email"),
      await notice("local:client", "auth.e2e-inbox"),
      await notice("local:cd", "someone-else"),
    ];

    const client = await listIds("local:client");
    expect(client).toEqual(expect.arrayContaining([shown.client, shown.clientRead]));
    for (const id of [...hidden, shown.pm, shown.demo]) expect(client).not.toContain(id);
    expect(client.indexOf(shown.clientRead)).toBeLessThan(client.indexOf(shown.client));

    expect(await listIds("local:pm")).toContain(shown.pm);
    const demo = await listIds("local:demo");
    expect(demo).toContain(shown.demo);
    expect(demo).not.toContain(shown.client);
  });

  it("counts the unread, marks one read once, and refuses another's notice as missing", async () => {
    const before = await unread("local:client");
    const first = await notice("local:client", "count-1");
    await notice("local:client", "count-2");
    await notice("local:client", "count-read", "read");
    expect(await unread("local:client")).toBe(before + 2);

    const bearer = await as("local:client");
    const marked = await http()
      .post(`/me/notifications/${first}/read`)
      .set("authorization", bearer)
      .expect(200);
    expect(marked.body.data).toMatchObject({ id: first, status: "read", channel: "in_app" });
    expect(await unread("local:client")).toBe(before + 1);
    await http().post(`/me/notifications/${first}/read`).set("authorization", bearer).expect(200);
    expect(await unread("local:client")).toBe(before + 1);

    const others = await notice("local:cd", "not-yours");
    const queued = await notice("local:client", "still-queued", "queued");
    await http().post(`/me/notifications/${others}/read`).set("authorization", bearer).expect(404);
    await http().post(`/me/notifications/${queued}/read`).set("authorization", bearer).expect(404);
    await http().post("/me/notifications/not-a-uuid/read").set("authorization", bearer).expect(400);
    const untouched = await prisma.notification.findFirstOrThrow({ where: { id: others } });
    expect(untouched.status).toBe("delivered");
  });

  it("marks every own unread notice read and leaves everyone else's alone", async () => {
    await notice("local:demo", "all-1");
    await notice("local:demo", "all-2");
    const others = await notice("local:pm", "pm-stays-unread");
    const res = await http()
      .post("/me/notifications/read-all")
      .set("authorization", await as("local:demo"))
      .expect(200);
    expect(res.body.data.marked).toBeGreaterThanOrEqual(2);
    expect(await unread("local:demo")).toBe(0);
    const untouched = await prisma.notification.findFirstOrThrow({ where: { id: others } });
    expect(untouched.status).toBe("delivered");
  });
});
