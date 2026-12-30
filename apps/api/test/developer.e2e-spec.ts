import { errors, type ProviderKeySet, type ServerReport } from "@ampm/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { ENV, type Env } from "../src/env.js";
import {
  NOTIFICATION_ADAPTERS,
  type NotificationAdapters,
} from "../src/modules/admin/notification/notification.adapter.js";
import { ProviderKeysStore } from "../src/common/provider-keys/provider-keys.store.js";
import { ProviderKeyTry } from "../src/modules/developer/provider-key-try.js";
import { REPORT } from "./server-report.js";
import { startApi, type TestApi } from "./start-api.js";

const SA = "local:admin";
const OTHERS = ["pm", "sm", "ht", "cd", "vc", "rg", "hl", "fa", "client", "prospect"];
const TOKEN = "change-me-access-token-9f3c";
const HOOK = "change-me-a-long-synthetic-hook";
const WHATSAPP = { accessToken: TOKEN, phoneNumberId: "106540352242922" };

/** Stands in for the providers: says no when told to, and remembers what it was given. */
class FakeTry extends ProviderKeyTry {
  refuses = false;
  readonly tried: ProviderKeySet[] = [];
  override async run(set: ProviderKeySet): Promise<void> {
    this.tried.push(set);
    if (this.refuses) throw errors.validation([{ path: "values.accessToken", message: "No" }]);
  }
}

describe("The Developer page (e2e)", () => {
  let app: NestExpressApplication;
  let mint: TestApi["mint"];
  let prisma: PrismaService;
  const providers = new FakeTry();

  beforeAll(async () => {
    ({ app, mint } = await startApi((builder) =>
      builder.overrideProvider(ProviderKeyTry).useValue(providers),
    ));
    prisma = app.get(PrismaService);
    await clear();
  });
  beforeEach(() => {
    providers.refuses = false;
  });
  afterAll(async () => {
    await clear();
    await app.close();
  });

  async function clear() {
    await prisma.providerKeySet.deleteMany();
    await prisma.updateJob.deleteMany();
    await prisma.serverReport.deleteMany();
    await app.get(ProviderKeysStore).refresh();
  }

  type Method = "get" | "post" | "put";
  const call = async (subject: string, method: Method, path: string, body?: object) =>
    request(app.getHttpServer())
      [method](`/admin/developer${path}`)
      .set("authorization", `Bearer ${await mint(subject)}`)
      .send(body);
  const save = (body: object) => call(SA, "put", "/keys", body);
  const setOf = (body: { data: { sets: { set: string }[] } }, set: string) =>
    body.data.sets.find((one) => one.set === set);
  /** The last thing recorded of one record; those of earlier runs stay in the database, since nothing takes them out. */
  const lastAudit = (entityType: string, entityId: string) =>
    prisma.auditEvent.findFirst({
      where: { entityType, entityId },
      orderBy: { id: "desc" },
    });

  /** What the helper on the server writes, as it would after a look. */
  const helperSays = (report: Partial<ServerReport> = {}, seenAt = new Date()) => {
    const said = { reportJson: { ...REPORT, ...report }, reportedAt: seenAt, seenAt };
    return prisma.serverReport.upsert({
      where: { serverKey: "production" },
      create: { serverKey: "production", ...said },
      update: said,
    });
  };

  it("is not there for anybody but the Super Admin, whatever they ask of it", async () => {
    const asked: [Method, string, object?][] = [
      ["get", "/updates"],
      ["get", "/updates/apps"],
      ["post", "/updates/look"],
      ["post", "/updates/jobs", { kind: "roll_back" }],
      ["get", "/keys"],
      ["get", "/failures"],
      ["put", "/keys", { set: "whatsapp", values: WHATSAPP }],
      ["post", "/keys/remove", { set: "whatsapp" }],
    ];
    for (const other of OTHERS) {
      const statuses: number[] = [];
      for (const [method, path, body] of asked) {
        statuses.push((await call(`local:${other}`, method, path, body)).status);
      }
      expect(statuses, other).toEqual(asked.map(() => 404));
    }
    expect(await prisma.providerKeySet.count()).toBe(0);
    expect(await prisma.updateJob.count()).toBe(0);
  });

  it("lists every set, and what is not set says so", async () => {
    const { status, body, headers } = await call(SA, "get", "/keys");
    expect(status).toBe(200);
    expect(headers["cache-control"]).toBe("no-store");
    expect(body.data.asksForCode).toBe(false);
    expect(body.data.sets.map(({ set }: { set: string }) => set)).toEqual([
      "email",
      "payments",
      "sms",
      "whatsapp",
      "expo",
    ]);
    expect(setOf(body, "whatsapp")).toMatchObject({ source: "none", savedAt: null });
  });

  it("takes pasted keys at once, keeps them sealed, and never gives one back", async () => {
    const adapters = app.get<NotificationAdapters>(NOTIFICATION_ADAPTERS);
    expect(adapters.isLive("whatsapp")).toBe(false);
    const { status, body } = await save({ set: "whatsapp", values: WHATSAPP });
    expect(status).toBe(200);
    expect(adapters.isLive("whatsapp")).toBe(true);
    expect(app.get<Env>(ENV).WHATSAPP_ACCESS_TOKEN).toBe(TOKEN);
    expect(setOf(body, "whatsapp")).toMatchObject({
      ...{ source: "portal", isReadable: true },
      parts: [
        { name: "accessToken", isSecret: true, shown: "…9f3c" },
        { name: "phoneNumberId", isSecret: false, shown: "106540352242922" },
        ...["appSecret", "verifyToken"].map((name) => ({ name, isSecret: true, shown: null })),
      ],
    });
    const answers = [body, (await call(SA, "get", "/keys")).body];
    const row = await prisma.providerKeySet.findUniqueOrThrow({ where: { setKey: "whatsapp" } });
    const recorded = await lastAudit("provider_keys", row.id);
    expect(JSON.stringify([answers, row, recorded])).not.toContain(TOKEN);
    expect(recorded).toMatchObject({
      action: "update",
      afterJson: { keys: "whatsapp", changed: ["accessToken", "phoneNumberId"] },
    });
  });

  it("keeps the parts that were left out", async () => {
    const { body } = await save({ set: "whatsapp", values: { phoneNumberId: "200" } });
    expect(setOf(body, "whatsapp")).toMatchObject({
      parts: [{ shown: "…9f3c" }, { shown: "200" }, { shown: null }, { shown: null }],
    });
    expect(app.get<Env>(ENV).WHATSAPP_ACCESS_TOKEN).toBe(TOKEN);
  });

  it("saves nothing the provider refused, or that is not whole", async () => {
    providers.refuses = true;
    expect((await save({ set: "whatsapp", values: { phoneNumberId: "300" } })).status).toBe(400);
    providers.refuses = false;
    const half = await save({ set: "payments", values: { keyId: "rzp_test_synthetic" } });
    expect(half.status).toBe(400);
    expect(half.body.error.details).toEqual(
      ["keySecret", "webhookSecret"].map((part) => ({
        path: `values.${part}`,
        message: "This is needed as well",
      })),
    );
    expect(app.get<Env>(ENV)).toMatchObject({
      WHATSAPP_PHONE_NUMBER_ID: "200",
      PAYMENT_PROVIDER: "stub",
    });
    expect(providers.tried).not.toContain("payments");
  });

  it("refuses a test key once real payments are on, and codes back on the screen", async () => {
    const live = { keyId: "rzp_live_synthetic", keySecret: "change-me", webhookSecret: HOOK };
    expect((await save({ set: "payments", values: live })).status).toBe(200);
    const test = await save({ set: "payments", values: { ...live, keyId: "rzp_test_synthetic" } });
    expect(test.status).toBe(400);
    expect(test.body.error.details[0].path).toBe("values.keyId");
    expect(app.get<Env>(ENV).RAZORPAY_KEY_ID).toBe("rzp_live_synthetic");
    const sms = {
      provider: "2factor",
      apiKey: "synthetic-key",
      senderId: "AMPMVS",
      signInTemplate: "1",
      entityId: "2",
      showsCodes: "false",
    };
    const testMobile = "+919876543210";
    expect((await save({ set: "sms", values: sms, testMobile })).status).toBe(200);
    expect(app.get<Env>(ENV).CLIENT_OTP_SCREEN_ECHO).toBe(false);
    const shows = await save({ set: "sms", values: { showsCodes: "true" }, testMobile });
    expect(shows.status).toBe(400);
    expect(shows.body.error.details[0].path).toBe("values.showsCodes");
  });

  it("asks for all of another Razorpay key: its webhook has a secret of its own", async () => {
    const other = await save({
      set: "payments",
      values: { keyId: "rzp_live_other", keySecret: "s" },
    });
    expect(other.status).toBe(400);
    expect(other.body.error.details).toEqual([
      { path: "values.webhookSecret", message: "This is needed as well" },
    ]);
    expect((await save({ set: "payments", values: { webhookSecret: `${HOOK}2` } })).status).toBe(
      200,
    );
    expect(app.get<Env>(ENV)).toMatchObject({
      RAZORPAY_KEY_ID: "rzp_live_synthetic",
      RAZORPAY_WEBHOOK_SECRET: `${HOOK}2`,
    });
  });

  it("removes no keys that hold real payments on, or the codes off the screen", async () => {
    vi.stubEnv("CLIENT_OTP_SCREEN_ECHO", "true");
    const remove = (set: ProviderKeySet) => call(SA, "post", "/keys/remove", { set });
    try {
      for (const set of ["payments", "sms"] as const) {
        const { status, body } = await remove(set);
        expect(status, set).toBe(409);
        expect(body.error.message).toContain("Paste new ones over them");
      }
      expect(app.get<Env>(ENV)).toMatchObject({
        RAZORPAY_KEY_ID: "rzp_live_synthetic",
        CLIENT_OTP_SCREEN_ECHO: false,
      });
      vi.stubEnv("CLIENT_OTP_SCREEN_ECHO", "false");
      expect((await remove("sms")).status).toBe(200);
    } finally {
      vi.unstubAllEnvs();
    }
    await prisma.providerKeySet.deleteMany({ where: { setKey: "payments" } });
    await app.get(ProviderKeysStore).refresh();
    expect(app.get<Env>(ENV).PAYMENT_PROVIDER).toBe("stub");
  });

  it("leaves the server's own keys in use when a saved set can't be opened, and says so", async () => {
    await prisma.providerKeySet.updateMany({ data: { sealed: "v1.broken" } });
    const { body } = await call(SA, "get", "/keys");
    expect(setOf(body, "whatsapp")).toMatchObject({ source: "portal", isReadable: false });
    expect(app.get<NotificationAdapters>(NOTIFICATION_ADAPTERS).isLive("whatsapp")).toBe(false);
  });

  it("gives the server's own back when a set is taken away, once", async () => {
    const { status, body } = await call(SA, "post", "/keys/remove", { set: "whatsapp" });
    expect(status).toBe(200);
    expect(setOf(body, "whatsapp")).toMatchObject({ source: "none" });
    expect(app.get<Env>(ENV).WHATSAPP_ACCESS_TOKEN).toBeUndefined();
    expect((await call(SA, "post", "/keys/remove", { set: "whatsapp" })).status).toBe(404);
  });

  it("starts nothing while no helper listens", async () => {
    const { body } = await call(SA, "get", "/updates");
    expect(body.data).toMatchObject({ isHelperHere: false, report: null, current: null });
    const refused = await call(SA, "post", "/updates/jobs", { kind: "roll_back" });
    expect(refused.status).toBe(409);
    await helperSays({}, new Date(Date.now() - 10 * 60_000));
    expect((await call(SA, "get", "/updates")).body.data.isHelperHere).toBe(false);
  });

  it("hands on all of what the helper found, and what an older one didn't look for is not known", async () => {
    await helperSays();
    const read = async () => (await call(SA, "get", "/updates")).body.data.report;
    expect(await read()).toEqual(REPORT);
    const { github: _github, parts: _parts, ...older } = REPORT;
    await prisma.serverReport.update({
      where: { serverKey: "production" },
      data: { reportJson: older },
    });
    expect(await read()).toEqual({ ...REPORT, github: null, parts: [] });
  });

  it("writes down one job at a time, for the version that was on the page", async () => {
    await helperSays();
    const release = (letter: string) =>
      call(SA, "post", "/updates/jobs", { kind: "release", commit: letter.repeat(40) });
    expect((await release("c")).status).toBe(409);
    const both = await Promise.all([release("b"), release("b")]);
    expect(both.map(({ status }) => status).toSorted()).toEqual([200, 409]);
    const board = (await call(SA, "get", "/updates")).body.data;
    expect(board.current).toMatchObject({
      kind: "release",
      status: "waiting",
      commit: "b".repeat(40),
    });
    expect(await lastAudit("update_job", board.current.id)).toMatchObject({
      action: "create",
      afterJson: { kind: "release", commit: "b".repeat(40) },
    });
  });

  it("drops a job nobody picked up", async () => {
    await prisma.updateJob.updateMany({ data: { createdAt: new Date(Date.now() - 11 * 60_000) } });
    const { current, history } = (await call(SA, "get", "/updates")).body.data;
    expect(current).toBeNull();
    expect(history[0]).toMatchObject({ status: "failed", kind: "release" });
  });

  it("waits for the tests and for a wedding, and asks for Expo's key before the phones", async () => {
    const release = () =>
      call(SA, "post", "/updates/jobs", { kind: "release", commit: "b".repeat(40) });
    await helperSays({ checks: "running" });
    expect((await release()).status).toBe(409);
    await helperSays({ weddingLive: "until 3 January" });
    expect((await release()).status).toBe(409);
    await helperSays();
    const update = await call(SA, "post", "/updates/jobs", {
      kind: "app_update",
      message: "Forms keep their button",
    });
    expect(update.status).toBe(409);
    expect((await call(SA, "get", "/updates/apps")).body.data).toEqual({ state: "no_key" });
    expect(await prisma.updateJob.count({ where: { status: "waiting" } })).toBe(0);
  });

  it("asks the helper to look again", async () => {
    const before = new Date();
    expect((await call(SA, "post", "/updates/look")).status).toBe(200);
    const row = await prisma.serverReport.findUniqueOrThrow({
      where: { serverKey: "production" },
    });
    expect(row.askedAt?.getTime()).toBeGreaterThanOrEqual(before.getTime());
  });
});
