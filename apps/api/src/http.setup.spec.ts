import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { corsOptions, HTTP_APP_OPTIONS, isParsedAsJson, refuseOldApps } from "./http.setup.js";

describe("an app that is too old (D-462)", () => {
  const app = express()
    .use(refuseOldApps(2))
    .get("/hotels", (_req, res) => void res.json({ data: [] }));

  it("is told to update, whatever it asks", async () => {
    const answer = await request(app).get("/hotels").set("x-ampm-contract", "1");
    expect(answer.status).toBe(426);
    expect(answer.body).toMatchObject({ error: { code: "app_outdated" } });
  });

  it("is served from the oldest contract on, as is whoever sends none", async () => {
    await request(app).get("/hotels").set("x-ampm-contract", "2").expect(200);
    await request(app).get("/hotels").expect(200);
  });
});

describe("the HTTP settings main.ts and the e2e suite share", () => {
  it("keeps the raw request bytes for the webhook, and registers no parser but JSON (D-187)", () => {
    expect(HTTP_APP_OPTIONS).toEqual({ rawBody: true, bodyParser: false });
  });

  it("parses every JSON body but Meta's reports, which their route reads after the guards (D-439)", () => {
    const taken = (url: string, type?: string) =>
      isParsedAsJson({ url, headers: type === undefined ? {} : { "content-type": type } });
    expect(taken("/leads", "application/json")).toBe(true);
    expect(taken("/leads?a=1", "Application/JSON; charset=utf-8")).toBe(true);
    for (const other of [undefined, "text/csv", "application/jsonp", "application/octet-stream"]) {
      expect(taken("/leads", other), String(other)).toBe(false);
    }
    const reports = "/notifications/webhooks/whatsapp";
    for (const url of [reports, `${reports}/`, `${reports}?x=1`, reports.toUpperCase()]) {
      expect(taken(url, "application/json"), url).toBe(false);
    }
    expect(taken("/notifications/webhooks/resend", "application/json")).toBe(true);
  });

  it("lets the web portals read the request id, a busy answer's Retry-After (D-187) and an issued device id (D-232)", () => {
    const options = corsOptions({
      CORS_ORIGINS: ["https://app.example.test"],
      NODE_ENV: "production",
    });
    expect(options.origin).toEqual(["https://app.example.test"]);
    expect(options.exposedHeaders).toEqual(["x-request-id", "retry-after", "x-ampm-device"]);
    expect(options.allowedHeaders).toEqual(
      expect.arrayContaining(["x-ampm-device", "x-ampm-contract"]),
    );
  });

  it("allows the local Metro and Next origins in development when none are configured", () => {
    expect(corsOptions({ CORS_ORIGINS: [], NODE_ENV: "development" }).origin).toEqual([
      "http://localhost:8082",
      "http://localhost:3417",
    ]);
    expect(corsOptions({ CORS_ORIGINS: [], NODE_ENV: "production" }).origin).toEqual([]);
  });
});
