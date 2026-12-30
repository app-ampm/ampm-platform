import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from "vitest";

import { AppLogger } from "../src/common/logger.service.js";
import { requestContext } from "../src/common/request-context.js";
import { startApi } from "./start-api.js";

const ID = "0196a0b0-0000-7000-8000-00000000a001";

/** The line each request leaves in the log: what was asked, how it was answered and how long it took. */
describe("A request's line in the log (e2e)", () => {
  let app: NestExpressApplication;
  let mint: (subject: string) => Promise<string>;
  let info: MockInstance<AppLogger["info"]>;

  beforeAll(async () => {
    ({ app, mint } = await startApi());
    info = vi.spyOn(app.get(AppLogger), "info");
  });
  beforeEach(() => {
    info.mockClear();
  });
  afterAll(() => app.close());

  const lines = () => info.mock.calls.filter(([event]) => event === "http.request");
  /** The answer reaches the caller a moment before the server is done with it. */
  const line = () => vi.waitUntil(() => lines()[0]?.[1]);

  it("names the route, not the address", async () => {
    await request(app.getHttpServer()).get(`/hotels/${ID}?q=priya`).expect(401);
    expect(await line()).toEqual({
      method: "GET",
      route: "/hotels/:hotelId",
      status: 401,
      ms: expect.any(Number),
    });
    expect(lines()).toHaveLength(1);
  });

  it("is written as the person who asked", async () => {
    let who: string | undefined;
    info.mockImplementation((event) => {
      const principal = requestContext.principal();
      if (event === "http.request" && principal?.type === "staff") who = principal.userId;
    });
    const token = await mint("local:pm");
    await request(app.getHttpServer())
      .get("/me")
      .set("authorization", `Bearer ${token}`)
      .expect(200);
    await vi.waitUntil(() => who);
    info.mockReset();
  });

  it("is there for an address nobody answers and a body nobody can read", async () => {
    await request(app.getHttpServer()).get("/rsvp-of-somebody/secret").expect(404);
    expect(await line()).toMatchObject({ route: "none", status: 404 });
    info.mockClear();
    await request(app.getHttpServer())
      .post("/auth/sign-in")
      .set("content-type", "application/json")
      .send("{")
      .expect(400);
    expect(await line()).toMatchObject({ method: "POST", route: "none", status: 400 });
  });
});
