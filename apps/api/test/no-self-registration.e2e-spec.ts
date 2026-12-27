import { randomUUID } from "node:crypto";

import { RequestMethod } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { IS_PUBLIC } from "../src/policy/decorators.js";
import { controllerRoutes, handlerOf } from "../src/policy/testing/controller-routes.js";
import { startApi } from "./start-api.js";

// The metadata key Nest stores a route's path under (@Controller, @Post); a stable framework constant.
const PATH_METADATA = "path";
const WRITES = {
  [RequestMethod.POST]: "post",
  [RequestMethod.PUT]: "put",
  [RequestMethod.PATCH]: "patch",
} as const;

/**
 * Every route that takes something from a visitor who has not signed in. The `dev-login` ones are left out: they sign
 * in accounts there already are, and only on a developer's machine (DevLoginService).
 */
const publicWrites = controllerRoutes().flatMap((route) => {
  const handler = handlerOf(route);
  const verb = WRITES[route.method as keyof typeof WRITES];
  if (!verb || !Reflect.getMetadata(IS_PUBLIC, handler)) return [];
  const parts: string[] = [
    Reflect.getMetadata(PATH_METADATA, route.cls),
    Reflect.getMetadata(PATH_METADATA, handler),
  ];
  const path = `/${parts.join("/")}`;
  return path.startsWith("/auth/dev-login") ? [] : [{ path, verb }];
});

/**
 * AC-02.10: nobody makes themself a login (decision Q2). What a sign-up form sends is sent to every route a visitor
 * can reach, which are found from the routes themselves, so that a new one is asked too; no user comes of any.
 */
describe("Nobody signs themself up (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
  });
  afterAll(async () => app.close());

  it("AC-02.10: makes no user, whichever public route is sent a name, an email and a password", async () => {
    expect(publicWrites.length).toBeGreaterThan(10);
    const before = await prisma.user.count();
    const person = {
      name: "Ina Intruder",
      email: "e2e-intruder@example.com",
      phone: "+919812300045",
      password: `${randomUUID()} Aa1`,
      userType: "client",
    };
    for (const { path, verb } of publicWrites) {
      const asked = path.replace(/:\w+/g, () => randomUUID());
      const res = await request(app.getHttpServer())[verb](asked).send(person);
      expect(JSON.stringify(res.body), path).not.toMatch(/"(accessToken|sessionToken|token)":/);
    }
    expect(await prisma.user.count()).toBe(before);
    expect(await prisma.user.count({ where: { email: person.email } })).toBe(0);
  });
});
