import { randomUUID } from "node:crypto";

import { CONTRACT_HEADER } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

/** The welcome of a new colleague (D-476), end to end: there until they put it away, and then gone on every device. */
describe("The welcome of a new colleague (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  async function newcomer(userType: "staff" | "client" = "staff") {
    const subject = `local:welcome-${randomUUID()}`;
    const { id } = await prisma.user.create({
      data: {
        ...{ userType, status: "active", name: "Nisha New", identitySubject: subject },
        email: `${subject.slice(6)}@example.com`,
      },
      select: { id: true },
    });
    return { id, bearer: await mint(subject) };
  }

  const me = (bearer: string) =>
    request(app.getHttpServer())
      .get("/me")
      .set("authorization", `Bearer ${bearer}`)
      .set(CONTRACT_HEADER, "1")
      .expect(200);
  const putAway = (bearer: string) =>
    request(app.getHttpServer()).post("/me/welcome").set("authorization", `Bearer ${bearer}`);
  const putAwayAt = async (id: string) =>
    (await prisma.user.findUniqueOrThrow({ where: { id }, select: { welcomedAt: true } }))
      .welcomedAt;

  it("is there until they put it away, once and for good", async () => {
    const { id, bearer } = await newcomer();
    expect((await me(bearer)).body.data.needsWelcome).toBe(true);
    expect((await me(bearer)).body.data.needsWelcome).toBe(true);

    const answer = await putAway(bearer).expect(200);
    expect(answer.body.data).toEqual({ isPutAway: true });
    expect((await me(bearer)).body.data).not.toHaveProperty("needsWelcome");

    const first = await putAwayAt(id);
    expect(first).toBeInstanceOf(Date);
    await putAway(bearer).expect(200);
    expect(await putAwayAt(id)).toEqual(first);
  });

  it("is one person's own: a colleague's stays", async () => {
    const [one, other] = [await newcomer(), await newcomer()];
    await putAway(one.bearer).expect(200);
    expect((await me(other.bearer)).body.data.needsWelcome).toBe(true);
  });

  it("is the team's alone, and asks who is there", async () => {
    const client = await newcomer("client");
    expect((await me(client.bearer)).body.data).not.toHaveProperty("needsWelcome");
    await putAway(client.bearer).expect(404);
    await request(app.getHttpServer()).post("/me/welcome").expect(401);
  });
});
