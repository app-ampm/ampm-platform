import { createServer, request as forward } from "node:http";
import type { AddressInfo } from "node:net";

import type { NestExpressApplication } from "@nestjs/platform-express";
import { CHAT_SOCKET_EVENTS, type ChatSocketAck } from "@ampm/core";
import { io, type Socket } from "socket.io-client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { ChatGateway } from "../src/modules/chat/chat.gateway.js";
import { removeAuditEvents } from "./remove-audit-events.js";
import { startApi } from "./start-api.js";

/** Fixtures share this account-name prefix and contact-email prefix, so cleanup is self-contained. */
const TAG = "E2E-ChatLive";
const EMAIL_PREFIX = "e2e-chatlive";
const BASE = "/chat/conversations";
/** How long a test waits to be sure an event did NOT arrive. */
const QUIET_MS = 300;

/**
 * Live chat's real-time channel end to end (W4 slice 4b, D-221), with real sockets on a listening API:
 * the handshake refuses a missing or bad token; a REST write tells who reaches the conversation, and
 * no one else; joining takes the read check; messages arrive as each side sees them; typing and read
 * receipts reach the other side; Finance may follow but not type; a socket whose session ended is cut
 * off by the sweep.
 */
describe("Live chat gateway (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;
  let url = "";
  const subjects = { a: `local:${EMAIL_PREFIX}-a`, b: `local:${EMAIL_PREFIX}-b` };
  const sockets: Socket[] = [];

  async function removeFixtures(): Promise<void> {
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: TAG } },
      select: { id: true },
    });
    const accountIds = accounts.map((account) => account.id);
    const conversations = await prisma.conversation.findMany({
      where: { accountId: { in: accountIds } },
      select: { id: true },
    });
    const ids = conversations.map((row) => row.id);
    await removeAuditEvents(prisma, {
      where: { entityType: "conversation", entityId: { in: ids } },
    });
    await prisma.notification.deleteMany({
      where: { entityType: "conversation", entityId: { in: ids } },
    });
    await prisma.message.deleteMany({ where: { conversationId: { in: ids } } });
    await prisma.conversation.deleteMany({ where: { id: { in: ids } } });
    const users = await prisma.user.findMany({
      where: { email: { startsWith: EMAIL_PREFIX } },
      select: { id: true },
    });
    const userIds = users.map((user) => user.id);
    await prisma.accountContact.deleteMany({ where: { accountId: { in: accountIds } } });
    await prisma.clientAccount.deleteMany({ where: { id: { in: accountIds } } });
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  async function provision(key: "a" | "b"): Promise<void> {
    const account = await prisma.clientAccount.create({
      data: { name: `${TAG} ${key}`, status: "active" },
      select: { id: true },
    });
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name: `Client ${key.toUpperCase()}`,
        email: `${EMAIL_PREFIX}-${key}@example.com`,
        status: "active",
        identitySubject: subjects[key],
      },
      select: { id: true },
    });
    await prisma.accountContact.create({
      data: { accountId: account.id, name: `Client ${key}`, relation: "primary", userId: user.id },
    });
  }

  /** A connected socket for a subject, or the handshake's refusal. */
  async function connect(
    token: string | null,
    via: { url: string; transports: string[] } = { url, transports: ["websocket"] },
  ): Promise<Socket> {
    const socket = io(via.url, {
      auth: token ? { token } : {},
      transports: via.transports,
      tryAllTransports: true,
      forceNew: true,
      reconnection: false,
    });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once("connect", () => resolve());
      socket.once("connect_error", (error) => reject(error));
    });
    return socket;
  }
  const as = async (subject: string) => connect(await mint(subject));

  /** The next event of a kind, or a failure after a second. */
  function next<T>(socket: Socket, event: string): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`no ${event}`)), 1_000);
      socket.once(event, (payload: T) => {
        clearTimeout(timer);
        resolve(payload);
      });
    });
  }

  /** Whether an event arrives within the quiet window (to prove it does not). */
  function arrives(socket: Socket, event: string): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), QUIET_MS);
      socket.once(event, () => {
        clearTimeout(timer);
        resolve(true);
      });
    });
  }

  const ask = (socket: Socket, event: string, conversationId: string): Promise<ChatSocketAck> =>
    socket.timeout(1_000).emitWithAck(event, { conversationId });

  const http = () => request(app.getHttpServer());
  const bearer = async (subject: string) => `Bearer ${await mint(subject)}`;

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
    await provision("a");
    await provision("b");
    await app.listen(0, "127.0.0.1");
    const { port } = app.getHttpServer().address() as AddressInfo;
    url = `http://127.0.0.1:${port}/chat`;
  });

  afterAll(async () => {
    for (const socket of sockets) socket.disconnect();
    await removeFixtures();
    await app.close();
  });

  it("refuses a handshake with no token or a bad one", async () => {
    await expect(connect(null)).rejects.toMatchObject({
      data: { ok: false, error: { code: "unauthenticated" } },
    });
    await expect(connect("not-a-token")).rejects.toMatchObject({
      data: { error: { code: "unauthenticated" } },
    });
  });

  it("still brings messages when a proxy refuses the WebSocket, by falling back to polling", async () => {
    // As Plesk's nginx does on AMPM's server (D-249): ordinary requests pass, an upgrade does not.
    const { port } = app.getHttpServer().address() as AddressInfo;
    const proxy = createServer((req, res) => {
      const { method, url: path, headers } = req;
      const onward = forward({ port, host: "127.0.0.1", method, path, headers }, (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(res);
      });
      onward.on("error", () => res.destroy());
      req.pipe(onward);
    });
    proxy.on("upgrade", (_req, socket) => socket.end("HTTP/1.1 400 Bad Request\r\n\r\n"));
    await new Promise<void>((resolve) => proxy.listen(0, "127.0.0.1", resolve));
    const { port: proxyPort } = proxy.address() as AddressInfo;
    try {
      const client = await connect(await mint(subjects.a), {
        url: `http://127.0.0.1:${proxyPort}/chat`,
        transports: ["websocket", "polling"],
      });
      expect(client.io.engine.transport.name).toBe("polling");
      const opened = await http()
        .post(BASE)
        .set("authorization", await bearer(subjects.a))
        .send({ subject: "Behind a proxy", body: "Can you hear me?" })
        .expect(201);
      const id: string = opened.body.data.id;
      expect(await ask(client, CHAT_SOCKET_EVENTS.join, id)).toEqual({ ok: true });
      const hears = next<{ body: string }>(client, CHAT_SOCKET_EVENTS.message);
      await http()
        .post(`${BASE}/${id}/messages`)
        .set("authorization", await bearer("local:sm"))
        .send({ body: "Loud and clear." })
        .expect(201);
      expect(await hears).toMatchObject({ body: "Loud and clear." });
      client.disconnect();
    } finally {
      proxy.closeAllConnections();
      proxy.close();
    }
  });

  it("tells who reaches a conversation, lets them follow it, and carries messages, typing and reads", async () => {
    const [clientA, clientB, sales, finance, hotel] = await Promise.all([
      as(subjects.a),
      as(subjects.b),
      as("local:sm"),
      as("local:fa"),
      as("local:ht"),
    ]);
    const salesHears = next<{ conversationId: string }>(sales, CHAT_SOCKET_EVENTS.conversation);
    const bHears = arrives(clientB, CHAT_SOCKET_EVENTS.conversation);
    const hotelHears = arrives(hotel, CHAT_SOCKET_EVENTS.conversation);
    const opened = await http()
      .post(BASE)
      .set("authorization", await bearer(subjects.a))
      .send({ subject: "Dates", body: "Is March free?" })
      .expect(201);
    const id: string = opened.body.data.id;
    expect(await salesHears).toEqual({ conversationId: id });
    expect(await bHears).toBe(false);
    expect(await hotelHears).toBe(false);

    expect(await ask(clientB, CHAT_SOCKET_EVENTS.join, id)).toMatchObject({
      ok: false,
      error: { code: "not_found" },
    });
    expect(await ask(hotel, CHAT_SOCKET_EVENTS.join, id)).toMatchObject({
      ok: false,
      error: { code: "not_found" },
    });
    for (const socket of [clientA, sales, finance])
      expect(await ask(socket, CHAT_SOCKET_EVENTS.join, id)).toEqual({ ok: true });

    const aGets = next<{ body: string; mine: boolean }>(clientA, CHAT_SOCKET_EVENTS.message);
    const salesGets = next<{ mine: boolean }>(sales, CHAT_SOCKET_EVENTS.message);
    const bGets = arrives(clientB, CHAT_SOCKET_EVENTS.message);
    await http()
      .post(`${BASE}/${id}/messages`)
      .set("authorization", await bearer("local:sm"))
      .send({ body: "Yes, it is." })
      .expect(201);
    expect(await aGets).toMatchObject({ body: "Yes, it is.", mine: false });
    expect(await salesGets).toMatchObject({ mine: true });
    expect(await bGets).toBe(false);

    const salesSeesTyping = next(sales, CHAT_SOCKET_EVENTS.typing);
    expect(await ask(clientA, CHAT_SOCKET_EVENTS.typing, id)).toEqual({ ok: true });
    expect(await salesSeesTyping).toEqual({ conversationId: id, side: "client", name: "Client A" });
    expect(await ask(finance, CHAT_SOCKET_EVENTS.typing, id)).toMatchObject({
      ok: false,
      error: { code: "forbidden" },
    });

    const salesSeesRead = next<{ side: string }>(sales, CHAT_SOCKET_EVENTS.read);
    await http()
      .post(`${BASE}/${id}/read`)
      .set("authorization", await bearer(subjects.a))
      .expect(200);
    expect(await salesSeesRead).toMatchObject({ conversationId: id, side: "client" });
  });

  it("emails the client once per run of unread replies, and only while no app of theirs is open", async () => {
    // The earlier tests' sockets would count as an open app.
    for (const socket of sockets) socket.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 100));
    const user = await prisma.user.findFirstOrThrow({
      where: { identitySubject: subjects.b },
      select: { id: true },
    });
    const sales = await bearer("local:sm");
    const opened = await http()
      .post(BASE)
      .set("authorization", await bearer(subjects.b))
      .send({ subject: "Menus", body: "Veg menu?" })
      .expect(201);
    const id: string = opened.body.data.id;
    const reply = (body: string) =>
      http().post(`${BASE}/${id}/messages`).set("authorization", sales).send({ body }).expect(201);
    const readAll = async () =>
      http()
        .post(`${BASE}/${id}/read`)
        .set("authorization", await bearer(subjects.b))
        .expect(200);
    const emails = () =>
      prisma.notification.findMany({
        where: { entityId: id, recipientId: user.id, templateKey: "chat.message" },
        select: { id: true },
      });

    await reply("Yes, we can.");
    await reply("Shall I send the options?");
    // One email for the run; its words are checked in chat-away.spec (the send job clears its data).
    expect(await emails()).toHaveLength(1);

    await readAll();
    const online = await as(subjects.b);
    await reply("Here they are.");
    expect(await emails()).toHaveLength(1);
    online.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 100));
    await readAll();
    await reply("Any thoughts?");
    expect(await emails()).toHaveLength(2);
  });

  it("refuses an event naming no conversation, and cuts off a socket whose session ended", async () => {
    const client = await as(subjects.a);
    expect(
      await client.timeout(1_000).emitWithAck(CHAT_SOCKET_EVENTS.join, { conversationId: "x" }),
    ).toMatchObject({ ok: false, error: { code: "validation_failed" } });
    const user = await prisma.user.findFirstOrThrow({
      where: { identitySubject: subjects.a },
      select: { id: true },
    });
    await prisma.session.updateMany({
      where: { userId: user.id },
      data: { revokedAt: new Date(), revokedReason: "test" },
    });
    const cut = next(client, "disconnect");
    await app.get(ChatGateway).sweep();
    expect(await cut).toBe("io server disconnect");
  });
});
