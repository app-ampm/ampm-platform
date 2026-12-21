import { randomInt } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { ErrorTracker, type TrackedError } from "../src/common/error-tracking/error-tracker.js";
import { startApi } from "./start-api.js";

const REPORT = {
  source: "app",
  scope: "screen",
  name: "TypeError",
  message: "No match for asha@example.com",
  stack: "    at Card (https://app.example.test/index-ab.js:1:2)",
  path: "/hotels",
  platform: "web",
};

/** A network of its own, so no run or test shares another's rate-limit bucket. */
const freshIp = () => `10.${randomInt(100, 250)}.${randomInt(0, 250)}.${randomInt(1, 250)}`;

/** The app's and the website's own errors, told to the API without a session (W8 slice 8d-2, D-254). */
describe("Error reports (e2e)", () => {
  let app: NestExpressApplication;
  const tracked: TrackedError[] = [];

  beforeAll(async () => {
    ({ app } = await startApi());
    app.set("trust proxy", true);
    vi.spyOn(app.get(ErrorTracker), "capture").mockImplementation((error?: TrackedError) => {
      if (error) tracked.push(error);
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const tell = (body: Record<string, unknown>, ip = freshIp()) =>
    request(app.getHttpServer()).post("/error-reports").set("X-Forwarded-For", ip).send(body);

  it("passes a report to the tracker, scrubbed again, without a session", async () => {
    const answer = await tell(REPORT).expect(202);
    expect(answer.body).toEqual({ data: { received: true } });
    expect(tracked).toEqual([
      {
        source: "app",
        event: "app.screen_error",
        name: "TypeError",
        message: "No match for [email]",
        stack: REPORT.stack,
        fields: { scope: "screen", path: "/hotels", platform: "web" },
      },
    ]);
  });

  it("refuses anything beyond the report's own fields, and one network's flood", async () => {
    await tell({ ...REPORT, props: { name: "Asha" } }).expect(400);
    const ip = freshIp();
    for (let sent = 0; sent < 20; sent += 1) await tell(REPORT, ip).expect(202);
    await tell(REPORT, ip).expect(429);
  });
});
