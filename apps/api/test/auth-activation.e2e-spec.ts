import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PrismaService } from "../src/db/prisma.service.js";
import { AuthTokenService } from "../src/identity/auth-token.service.js";
import { IDENTITY_ADAPTER } from "../src/identity/identity.types.js";
import type { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { startApi } from "./start-api.js";
import { makeTestWedding, removeTestWeddings } from "./wedding-fixtures.js";

const DOMAIN = "@activate-e2e.example";
const TAG = "E2E-Activation";

/**
 * Invitation activation end to end (Module A, feature 5.2, D-041): an invited user presents their
 * invite token together with a verified provider access token, and the API links the identity subject
 * and activates them. The e2e env uses the local identity adapter.
 */
describe("Activation (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let authTokens: AuthTokenService;
  let adapter: LocalIdentityAdapter;

  async function removeFixtures(): Promise<void> {
    const users = await prisma.user.findMany({
      where: { email: { endsWith: DOMAIN } },
      select: { id: true },
    });
    for (const user of users) {
      await prisma.authToken.deleteMany({ where: { userId: user.id } });
      await prisma.session.deleteMany({ where: { userId: user.id } });
      await prisma.projectMember.deleteMany({ where: { userId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
    await removeTestWeddings(prisma, TAG);
  }

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    authTokens = app.get(AuthTokenService);
    adapter = app.get(IDENTITY_ADAPTER) as LocalIdentityAdapter;
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  async function invited(handle: string): Promise<{ id: string; email: string }> {
    const email = `${handle}${DOMAIN}`;
    const user = await prisma.user.create({
      data: { userType: "staff", name: handle, email, status: "invited" },
    });
    return { id: user.id, email };
  }

  /** An invited client with an invited wedding membership — the shape feature 5.3 creates. */
  async function invitedClient(
    handle: string,
  ): Promise<{ id: string; email: string; projectId: string }> {
    const email = `${handle}${DOMAIN}`;
    const projectId = await makeTestWedding(prisma, { name: `${TAG} ${handle}` });
    const user = await prisma.user.create({
      data: {
        userType: "client",
        name: handle,
        email,
        status: "invited",
        memberships: {
          create: {
            projectId,
            projectRole: "client_representative",
            clientSide: "bride",
            status: "invited",
          },
        },
      },
    });
    return { id: user.id, email, projectId };
  }

  it("activates a client and joins the wedding, which /me then shows (B1)", async () => {
    const client = await invitedClient("joiner");
    const token = await authTokens.issueInvite(client.id);
    const subject = "local:joiner-activated";
    const access = await adapter.mint(subject, { email: client.email });

    await http()
      .post("/auth/activate")
      .set("authorization", `Bearer ${access}`)
      .send({ token })
      .expect(200);

    // The membership moved invited -> active with accepted_at, so the client now reaches its wedding.
    const membership = await prisma.projectMember.findFirstOrThrow({
      where: { userId: client.id },
    });
    expect(membership.status).toBe("active");
    expect(membership.acceptedAt).not.toBeNull();

    // Reading as the activated client, /me carries the wedding (before the fix it was empty).
    const asClient = await adapter.mint(subject, { email: client.email });
    const me = await http().get("/me").set("authorization", `Bearer ${asClient}`).expect(200);
    expect(me.body.data.memberships).toEqual([
      expect.objectContaining({
        projectId: client.projectId,
        projectRole: "client_representative",
      }),
    ]);
  });

  it("activates an invited user, then refuses to reuse the invite", async () => {
    const user = await invited("pat");
    const token = await authTokens.issueInvite(user.id);
    const access = await adapter.mint("local:pat-activated", { email: user.email });

    const res = await http()
      .post("/auth/activate")
      .set("authorization", `Bearer ${access}`)
      .send({ token })
      .expect(200);
    expect(res.body.data).toMatchObject({ userId: user.id, status: "active" });

    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after.status).toBe("active");
    expect(after.identitySubject).toBe("local:pat-activated");

    // The invite is single-use.
    await http()
      .post("/auth/activate")
      .set("authorization", `Bearer ${access}`)
      .send({ token })
      .expect(401);
  });

  it("holds the guardrails: email mismatch, bad token, and missing provider token", async () => {
    const user = await invited("dana");
    const token = await authTokens.issueInvite(user.id);

    // The verified email must match the invitation.
    const wrongEmail = await adapter.mint("local:dana-wrong", { email: `other${DOMAIN}` });
    await http()
      .post("/auth/activate")
      .set("authorization", `Bearer ${wrongEmail}`)
      .send({ token })
      .expect(403);

    // An unknown invite token is rejected.
    const access = await adapter.mint("local:dana-ok", { email: user.email });
    await http()
      .post("/auth/activate")
      .set("authorization", `Bearer ${access}`)
      .send({ token: "not-a-real-token" })
      .expect(401);

    // No provider access token at all.
    await http().post("/auth/activate").send({ token }).expect(401);

    // An expired invite is refused.
    const eve = await invited("eve");
    const eveToken = await authTokens.issueInvite(eve.id);
    await prisma.authToken.updateMany({
      where: { userId: eve.id, purpose: "invite" },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const eveAccess = await adapter.mint("local:eve-ok", { email: eve.email });
    await http()
      .post("/auth/activate")
      .set("authorization", `Bearer ${eveAccess}`)
      .send({ token: eveToken })
      .expect(401);
  });

  // The activation screen's path under the local provider: the invite link stands in for the provider
  // sign-in, then the real activation links the subject, and the person signs in as usual afterwards.
  it("activates from the invite link alone under the local provider, then dev sign-in works", async () => {
    const user = await invited("ira");
    const token = await authTokens.issueInvite(user.id);

    const exchanged = await http().post("/auth/dev-login/invite").send({ token }).expect(200);
    const access: string = exchanged.body.data.accessToken;
    expect(exchanged.body.data.user).toMatchObject({ id: user.id, email: user.email });
    // Exchanging checks the invitation but never claims it: activation still has it to claim.
    expect(await authTokens.findValidInvite(token)).not.toBeNull();

    await http()
      .post("/auth/activate")
      .set("authorization", `Bearer ${access}`)
      .send({ token })
      .expect(200);
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(after).toMatchObject({ status: "active", identitySubject: `local:${user.id}` });

    // The same token is now a session for the activated account, and the email dev sign-in finds it.
    const me = await http().get("/me").set("authorization", `Bearer ${access}`).expect(200);
    expect(me.body.data.principal.email).toBe(user.email);
    await http().post("/auth/dev-login").send({ email: user.email }).expect(200);

    // The redeemed link no longer exchanges, so a second visit is told it has expired or been used.
    const again = await http().post("/auth/dev-login/invite").send({ token }).expect(401);
    expect(again.body.error.message).toBe("Invalid or expired invitation");
  });

  it("tells an invite link for an account that is no longer invited apart (409)", async () => {
    const user = await invited("joy");
    const token = await authTokens.issueInvite(user.id);
    await prisma.user.update({ where: { id: user.id }, data: { status: "disabled" } });
    const res = await http().post("/auth/dev-login/invite").send({ token }).expect(409);
    expect(res.body.error.message).toBe("This account is already activated");
  });
});
