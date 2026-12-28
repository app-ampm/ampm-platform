import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ProviderKeysStore } from "../src/common/provider-keys/provider-keys.store.js";
import { PrismaService } from "../src/db/prisma.service.js";
import { StaffAlertRecipients } from "../src/modules/admin/notification/staff-alert-recipients.js";
import { ProviderKeyTry } from "../src/modules/developer/provider-key-try.js";
import { startApi, type TestApi } from "./start-api.js";

const KEYS = "/admin/developer/keys";
const TOKEN = "change-me-access-token-77ab";

/** Who hears that the keys of a provider changed (D-436), whoever changed them. */
describe("The notice of changed keys (e2e)", () => {
  let app: NestExpressApplication;
  let mint: TestApi["mint"];
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, mint } = await startApi((builder) =>
      builder.overrideProvider(ProviderKeyTry).useValue({ run: async () => undefined }),
    ));
    prisma = app.get(PrismaService);
    await clear();
  });
  afterAll(async () => {
    await clear();
    await app.close();
  });

  async function clear() {
    await prisma.providerKeySet.deleteMany();
    await app.get(ProviderKeysStore).refresh();
  }
  const send = async (method: "put" | "post", path: string, body: object) =>
    request(app.getHttpServer())
      [method](path)
      .set("authorization", `Bearer ${await mint("local:admin")}`)
      .send(body);
  const toldOf = (entityId: string) =>
    prisma.notification.findMany({ where: { templateKey: "system.keys_changed", entityId } });

  it("goes to every Super Admin, in the app and by email, at each change, and names no key", async () => {
    const admins = (await app.get(StaffAlertRecipients).ids(["SA"])).toSorted();
    expect(admins).not.toHaveLength(0);
    const values = { accessToken: TOKEN, phoneNumberId: "106540352242922" };
    expect((await send("put", KEYS, { set: "whatsapp", values })).status).toBe(200);
    const { id } = await prisma.providerKeySet.findUniqueOrThrow({ where: { setKey: "whatsapp" } });
    const saved = await toldOf(id);
    for (const channel of ["in_app", "email"]) {
      const whom = saved.filter((one) => one.channel === channel).map((one) => one.recipientId);
      expect(whom.toSorted(), channel).toEqual(admins);
    }
    expect((await send("post", `${KEYS}/remove`, { set: "whatsapp" })).status).toBe(200);
    const told = await toldOf(id);
    expect(told).toHaveLength(2 * saved.length);
    expect(JSON.stringify(told)).not.toContain(TOKEN);
  });
});
