import { randomInt, randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";

import type { NestExpressApplication } from "@nestjs/platform-express";
import { io } from "socket.io-client";
import request, { type Test } from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

// The code comes back in the answer (D-147), so the test needs no message to read it from.
process.env["CLIENT_OTP_SCREEN_ECHO"] = "true";

const COOKIE = "__Host-ampm_browser";
const EMAIL_PREFIX = "e2e-browser-sign-in";

/** One browser: it says so with each request, and keeps the cookie it is given unless it takes none. */
class Browser {
  cookie: string | null = null;

  constructor(
    private readonly server: ReturnType<NestExpressApplication["getHttpServer"]>,
    private readonly takesCookies = true,
  ) {}

  async post(path: string, body: object): Promise<{ readonly given: string | null; data: never }> {
    const call = request(this.server)
      .post(path)
      .set("origin", "https://app.example.com")
      .set("x-forwarded-for", `10.77.${randomInt(0, 250)}.${randomInt(0, 250)}`);
    const answer = await this.withCookie(call).send(body);
    expect(answer.status).toBe(200);
    const cookies: unknown = answer.headers["set-cookie"];
    const given = Array.isArray(cookies) ? String(cookies[0]) : null;
    if (given && this.takesCookies) this.cookie = given.split(";")[0] ?? null;
    return { given, data: answer.body.data as never };
  }

  me(token: string): Test {
    return this.withCookie(request(this.server).get("/me").set("authorization", `Bearer ${token}`));
  }

  private withCookie(call: Test): Test {
    return this.cookie ? call.set("cookie", `another=1; ${this.cookie}`) : call;
  }
}

/** A sign-in made in a browser goes on in that browser alone (D-473), over HTTP and for the live chat. */
describe("Signing in from a browser (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app } = await startApi());
    app.set("trust proxy", true);
    prisma = app.get(PrismaService);
    await app.listen(0, "127.0.0.1");
  });

  afterAll(async () => {
    const users = await prisma.user.findMany({
      where: { email: { startsWith: EMAIL_PREFIX } },
      select: { id: true },
    });
    const ids = users.map((user) => user.id);
    await prisma.authToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.session.deleteMany({ where: { userId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  });

  const browser = (takesCookies = true) => new Browser(app.getHttpServer(), takesCookies);

  async function client(): Promise<string> {
    const phone = `+919${String(randomInt(0, 1_000_000_000)).padStart(9, "0")}`;
    await prisma.user.create({
      data: {
        ...{ userType: "client", status: "active", name: "Cara Client", phone },
        email: `${EMAIL_PREFIX}-${randomUUID()}@example.com`,
        identitySubject: `local:${EMAIL_PREFIX}-${randomUUID()}`,
      },
    });
    return phone;
  }

  async function signIn(from: Browser): Promise<string> {
    const phone = await client();
    const asked = await from.post("/auth/client/code", { phone });
    const { screenCode: code } = asked.data as { screenCode: string };
    const granted = await from.post("/auth/client/sign-in", { phone, code, rememberDevice: true });
    return (granted.data as { accessToken: string }).accessToken;
  }

  it("goes on in the browser it was made in, and nowhere else", async () => {
    const mine = browser();
    const token = await signIn(mine);
    expect((await mine.me(token)).status).toBe(200);
    const elsewhere = await browser().me(token);
    expect(elsewhere.status).toBe(401);
    // Another browser of AMPM's has a cookie of its own, which doesn't help.
    const other = browser();
    await signIn(other);
    expect((await other.me(token)).status).toBe(401);
    // Being refused elsewhere ends nothing here.
    expect((await mine.me(token)).status).toBe(200);
  });

  it("gives a cookie no page can read, for longer than any sign-in lasts", async () => {
    const mine = browser();
    const { given } = await mine.post("/auth/client/code", { phone: await client() });
    expect(given).toMatch(new RegExp(`^${COOKIE}=[A-Za-z0-9_-]{43}; `));
    expect(given).toContain("HttpOnly");
    expect(given).toContain("Secure");
    expect(given).toContain("SameSite=Strict");
    expect(given).toContain("Path=/");
    expect(given).not.toContain("Domain");
    const days = Number(/Max-Age=(\d+)/.exec(given ?? "")?.[1]) / 86_400;
    expect(days).toBeGreaterThan(30);
  });

  it("keeps two people signed in, in two tabs of one browser", async () => {
    const mine = browser();
    const first = await signIn(mine);
    const kept = mine.cookie;
    const second = await signIn(mine);
    expect(mine.cookie).toBe(kept);
    expect((await mine.me(first)).status).toBe(200);
    expect((await mine.me(second)).status).toBe(200);
  });

  it("lets a browser that takes no cookies in as before", async () => {
    const strict = browser(false);
    expect((await strict.me(await signIn(strict))).status).toBe(200);
  });

  it("gives the app on a phone none, whose token the phone keeps safe itself", async () => {
    const answer = await request(app.getHttpServer())
      .post("/auth/client/code")
      .send({ phone: await client() });
    expect(answer.status).toBe(200);
    expect(answer.headers["set-cookie"]).toBeUndefined();
  });

  it("opens the live chat in that browser alone", async () => {
    const mine = browser();
    const token = await signIn(mine);
    const { port } = app.getHttpServer().address() as AddressInfo;
    const connects = (cookie: string | null) =>
      new Promise<string>((resolve) => {
        const socket = io(`http://127.0.0.1:${port}/chat`, {
          ...{ auth: { token }, transports: ["websocket"], reconnection: false, forceNew: true },
          ...(cookie ? { extraHeaders: { cookie } } : {}),
        });
        const done = (outcome: string) => {
          socket.close();
          resolve(outcome);
        };
        socket.on("connect", () => done("open"));
        socket.on("connect_error", (error) => done(error.message));
      });
    expect(await connects(null)).not.toBe("open");
    expect(await connects(mine.cookie)).toBe("open");
  });
});
