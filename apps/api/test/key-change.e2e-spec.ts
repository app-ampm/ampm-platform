import { randomBytes, randomUUID } from "node:crypto";

import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { issueInviteToken } from "../src/identity/auth-token.service.js";
import { SIGN_IN_KEYS, type SignInKeys } from "../src/identity/sign-in-keys.js";
import { stepAt, totpAt } from "../src/identity/totp.js";
import {
  KeyChangeService,
  sealAgainJob,
} from "../src/modules/admin/key-change/key-change.service.js";
import { startApi } from "./start-api.js";

const PREFIX = "key-change-";
const PASSWORD = "a long enough passphrase";
/** The settings this suite swaps for its run, restored afterwards. */
const SWAPPED = [
  "IDENTITY_PROVIDER",
  "AUTH_TOKEN_SECRET",
  "AUTH_TOKEN_SECRET_BEFORE",
  "AUTH_ENCRYPTION_KEY",
  "AUTH_ENCRYPTION_KEY_NUMBER",
  "AUTH_ENCRYPTION_KEYS_BEFORE",
] as const;
type Settings = Partial<Record<(typeof SWAPPED)[number], string>>;

/** Made at each run, so that no secret stands in the repository. */
const secret = () => randomBytes(32).toString("hex");
const key = () => randomBytes(32).toString("base64");
const FIRST = { AUTH_TOKEN_SECRET: secret(), AUTH_ENCRYPTION_KEY: key() } as const;
const SECOND = {
  AUTH_TOKEN_SECRET: secret(),
  AUTH_TOKEN_SECRET_BEFORE: FIRST.AUTH_TOKEN_SECRET,
  AUTH_ENCRYPTION_KEY: key(),
  AUTH_ENCRYPTION_KEY_NUMBER: "2",
  AUTH_ENCRYPTION_KEYS_BEFORE: `1:${FIRST.AUTH_ENCRYPTION_KEY}`,
} as const;

/** The API started again with a new encryption key and a new token secret (D-480): nobody on the team notices. */
describe("A change of AMPM's own keys (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let ipSeq = 0;
  const saved = new Map<string, string | undefined>();

  /** Stops the API, if it runs, and starts it with these settings and no other key. */
  async function restart(settings: Settings) {
    await app?.close();
    for (const name of SWAPPED) delete process.env[name];
    Object.assign(process.env, { IDENTITY_PROVIDER: "ampm", ...settings });
    ({ app } = await startApi());
    app.set("trust proxy", true);
    prisma = app.get(PrismaService);
  }
  beforeAll(async () => {
    for (const name of SWAPPED) saved.set(name, process.env[name]);
    await restart(FIRST);
  });
  afterAll(async () => {
    // Nobody made here is left with an authenticator that another suite's key can't open.
    await prisma.user.updateMany({
      where: { email: { startsWith: PREFIX } },
      data: { totpSecretEnc: null, totpPendingEnc: null },
    });
    await prisma.jobRun.deleteMany({ where: { jobName: sealAgainJob.name } });
    await app.close();
    for (const [name, value] of saved) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  const post = (path: string, body: object) =>
    request(app.getHttpServer())
      .post(path)
      .set("X-Forwarded-For", `10.44.${Math.floor(++ipSeq / 250)}.${ipSeq % 250}`)
      .send(body);
  const me = async (bearer: string) =>
    (await request(app.getHttpServer()).get("/me").set("authorization", `Bearer ${bearer}`)).status;

  /** Somebody of the team, activated through AMPM's own routes. */
  async function colleague() {
    const email = `${PREFIX}${randomUUID()}@example.com`;
    const { id } = await prisma.user.create({
      data: { userType: "staff", name: "Asha Staff", email, status: "invited" },
      select: { id: true },
    });
    const token = await prisma.$transaction((tx) => issueInviteToken(tx, id));
    const set = await post("/auth/activation/password", { token, password: PASSWORD });
    const totp: string = set.body.data.enrolment.secret;
    const code = totpAt(totp, stepAt(new Date()));
    const { status, body } = await post("/auth/activation/confirm", { token, code });
    expect(status).toBe(200);
    const { accessToken, recoveryCodes } = body.data as {
      accessToken: string;
      recoveryCodes: string[];
    };
    return { id, email, totp, accessToken, recoveryCodes };
  }
  type Colleague = Awaited<ReturnType<typeof colleague>>;

  /** Signs in with the password and what the second step takes; answers its status. */
  async function signIn({ email }: Colleague, proof: object) {
    const first = await post("/auth/sign-in", { email, password: PASSWORD });
    expect(first.status).toBe(200);
    return (await post("/auth/sign-in/code", { challenge: first.body.data.challenge, ...proof }))
      .status;
  }
  const sealedOf = async ({ id }: Colleague) =>
    (await prisma.user.findUniqueOrThrow({ where: { id } })).totpSecretEnc ?? "";
  const lastRun = () =>
    prisma.jobRun.findFirstOrThrow({
      where: { jobName: sealAgainJob.name },
      orderBy: { createdAt: "desc" },
    });

  it("keeps sessions, authenticators and recovery codes at work, and then lets the first key go", async () => {
    const asha = await colleague();
    expect(await sealedOf(asha)).toMatch(/^v1\./);

    await restart(SECOND);
    expect(await me(asha.accessToken)).toBe(200);
    // The code of the next half minute: the one of the activation is spent.
    expect(await signIn(asha, { code: totpAt(asha.totp, stepAt(new Date()) + 1) })).toBe(200);
    const [spare = "", another = ""] = asha.recoveryCodes;
    expect(await signIn(asha, { recoveryCode: spare })).toBe(200);
    expect(await signIn(asha, { recoveryCode: spare })).toBe(401);

    const vikram = await colleague();
    expect(await sealedOf(vikram)).toMatch(/^k2\./);
    const ofKeys = await prisma.userRecoveryCode.groupBy({
      by: ["userId", "keyNumber"],
      where: { userId: { in: [asha.id, vikram.id] } },
    });
    const numbers = new Map(ofKeys.map(({ userId, keyNumber }) => [userId, keyNumber]));
    expect([numbers.get(asha.id), numbers.get(vikram.id)]).toEqual([1, 2]);

    const { updatedAt } = await prisma.user.findUniqueOrThrow({ where: { id: asha.id } });
    // Other suites' accounts may stand here under keys of their own, which makes the run a failed one.
    await app
      .get(KeyChangeService)
      .run()
      .catch(() => undefined);
    expect(await sealedOf(asha)).toMatch(/^k2\./);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: asha.id } });
    expect(after.updatedAt).toEqual(updatedAt);

    // Without the first key: the authenticator still works, and what hung on that key is over.
    const { AUTH_TOKEN_SECRET_BEFORE: _, AUTH_ENCRYPTION_KEYS_BEFORE: __, ...alone } = SECOND;
    await restart(alone);
    expect(await me(asha.accessToken)).toBe(401);
    expect(app.get<SignInKeys>(SIGN_IN_KEYS).box.open(await sealedOf(asha))).toBe(asha.totp);
    expect(await signIn(asha, { recoveryCode: another })).toBe(401);
    expect(await signIn(vikram, { recoveryCode: vikram.recoveryCodes[0] })).toBe(200);
  });

  it("writes each run down, and says so when something can't be opened", async () => {
    const lost = await colleague();
    await prisma.user.updateMany({
      where: { id: { not: lost.id }, totpSecretEnc: { not: null } },
      data: { totpSecretEnc: null, totpPendingEnc: null },
    });
    await prisma.user.updateMany({
      where: { totpPendingEnc: { not: null } },
      data: { totpPendingEnc: null },
    });
    await prisma.providerKeySet.deleteMany();
    await app.get(KeyChangeService).run();
    expect(await lastRun()).toMatchObject({
      status: "succeeded",
      detailJson: { keyInUse: 2, authenticators: 0, providerKeys: 0, unreadable: 0 },
    });

    await restart({ ...FIRST, AUTH_ENCRYPTION_KEY_NUMBER: "3" });
    await expect(app.get(KeyChangeService).run()).rejects.toThrow(/^1 sealed values can't be/);
    const failed = await lastRun();
    expect(failed.status).toBe("failed");
    expect(await sealedOf(lost)).toMatch(/^k2\./);
  });
});
