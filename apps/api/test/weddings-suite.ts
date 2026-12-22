import type { NestExpressApplication } from "@nestjs/platform-express";
import request from "supertest";

import { PrismaService } from "../src/db/prisma.service.js";
import type { HotelEnquiryStatus, Prisma } from "../src/generated/prisma/client.js";
import { startApi } from "./start-api.js";
import { removeTestWeddings } from "./wedding-fixtures.js";

const FLAGS = "/admin/configurations/feature.flags";
export const WEDDINGS = "/projects-admin/weddings";

/** Days no test wedding is ever past: a year after the run, so the suite never goes stale. */
export const YEAR = new Date().getUTCFullYear() + 1;

/** The API with the wedding workspace on, two client accounts of its own, and what the suites do to them. */
export interface WeddingsSuite {
  readonly app: NestExpressApplication;
  readonly prisma: PrismaService;
  /** Switches the workspace; `false` is how AMPM's production has it. */
  switchTo(on: boolean): Promise<void>;
  /** One request as a seeded account ("local:pm"). */
  call(
    subject: string,
    method: "get" | "post" | "patch" | "put",
    path: string,
    body?: object,
  ): Promise<request.Response>;
  userId(subject: string): Promise<string>;
  /** The least a wedding needs, for `account`, led by the seeded project manager unless told otherwise. */
  minimal(name: string, extra?: object): Promise<Record<string, unknown>>;
  savedHotel(accountId: string, slug: string, projectId?: string): Promise<string>;
  enquiry(accountId: string, slug: string, status?: HotelEnquiryStatus): Promise<string>;
  agreement(accountId: string, status?: "sent" | "cancelled"): Promise<string>;
  readonly accountId: string;
  readonly otherAccountId: string;
  readonly demoAccountId: string;
  close(): Promise<void>;
}

/**
 * Starts the API, clears what an earlier run of the suite left, makes its accounts and switches the
 * workspace on. `tag` begins the name of everything it makes.
 *
 * @example
 * let suite: WeddingsSuite;
 * beforeAll(async () => (suite = await startWeddings("E2E-Weddings")));
 */
export async function startWeddings(tag: string): Promise<WeddingsSuite> {
  const { app, mint } = await startApi();
  const prisma = app.get(PrismaService);

  async function clear(): Promise<void> {
    const account = { account: { name: { startsWith: tag } } };
    const accounts = await prisma.clientAccount.findMany({
      where: { name: { startsWith: tag } },
      select: { id: true },
    });
    const accountId = { in: accounts.map((row) => row.id) };
    const weddings = await prisma.weddingProject.findMany({
      where: { accountId },
      select: { id: true },
    });
    const entityId = { in: weddings.map((row) => row.id) };
    await prisma.notification.deleteMany({ where: { entityType: "wedding_project", entityId } });
    await prisma.savedHotel.deleteMany({ where: account });
    await prisma.bookingMilestone.deleteMany({ where: { enquiry: { accountId } } });
    await prisma.hotelEnquiry.deleteMany({ where: { accountId } });
    // An agreement and its wedding point at each other: the wedding lets go first.
    await prisma.weddingProject.updateMany({
      where: { accountId },
      data: { primaryServiceAgreementId: null },
    });
    await prisma.serviceAgreement.deleteMany({ where: { accountId } });
    await removeTestWeddings(prisma, tag);
    await prisma.clientAccount.deleteMany({ where: { id: accountId } });
  }

  const account = async (name: string, extra: Partial<Prisma.ClientAccountCreateInput> = {}) => {
    const data = { name: `${tag} ${name}`, status: "active" as const, ...extra };
    return (await prisma.clientAccount.create({ data, select: { id: true } })).id;
  };
  const hotelId = async (slug: string) =>
    (await prisma.hotel.findUniqueOrThrow({ where: { slug }, select: { id: true } })).id;
  const userId = async (subject: string) =>
    (
      await prisma.user.findUniqueOrThrow({
        where: { identitySubject: subject },
        select: { id: true },
      })
    ).id;

  await clear();
  const accountId = await account("Sharma", {
    tentativeDateFrom: new Date(`${YEAR}-11-20T00:00:00.000Z`),
  });
  const otherAccountId = await account("Mehta");
  const demoAccountId = await account("Demo", { isDemo: true });

  const call: WeddingsSuite["call"] = async (subject, method, path, body) => {
    const bearer = `Bearer ${await mint(subject)}`;
    const sent = request(app.getHttpServer())[method](path).set("authorization", bearer);
    return body ? sent.send(body) : sent;
  };
  const switchTo = async (on: boolean) => {
    const value = on ? { weddings: true } : {};
    const { status } = await call("local:admin", "put", FLAGS, { value });
    if (status !== 200) throw new Error(`the weddings switch answered ${status}`);
  };
  await switchTo(true);

  return {
    app,
    prisma,
    switchTo,
    call,
    userId,
    accountId,
    otherAccountId,
    demoAccountId,
    minimal: async (name, extra = {}) => ({
      accountId,
      name: `${tag} ${name}`,
      dateFrom: `${YEAR}-11-20`,
      dateTo: `${YEAR}-11-22`,
      projectLeadUserId: await userId("local:pm"),
      ...extra,
    }),
    savedHotel: async (owner, slug, projectId) => {
      const data = {
        accountId: owner,
        hotelId: await hotelId(slug),
        savedByUserId: await userId("local:client"),
        projectId: projectId ?? null,
      };
      return (await prisma.savedHotel.create({ data, select: { id: true } })).id;
    },
    enquiry: async (owner, slug, status = "submitted") => {
      const data = {
        accountId: owner,
        hotelId: await hotelId(slug),
        requestedByUserId: await userId("local:client"),
        status,
        dateFrom: new Date(`${YEAR}-11-20T00:00:00.000Z`),
        dateTo: new Date(`${YEAR}-11-22T00:00:00.000Z`),
        guestEstimate: 200,
        milestones: { create: { milestoneType: "hold_placed" as const } },
      };
      return (await prisma.hotelEnquiry.create({ data, select: { id: true } })).id;
    },
    agreement: async (owner, status = "sent") => {
      const type = await prisma.serviceType.findUniqueOrThrow({
        where: { serviceKey: "negotiation" },
        select: { id: true },
      });
      const data = {
        accountId: owner,
        serviceTypeId: type.id,
        scopeText: "Plan the wedding",
        feeAmount: 100,
        feeStructure: "fixed" as const,
        status,
      };
      return (await prisma.serviceAgreement.create({ data, select: { id: true } })).id;
    },
    close: async () => {
      await switchTo(false);
      await clear();
      await app.close();
    },
  };
}
