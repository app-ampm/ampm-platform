import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client.js";

/**
 * Does something as the owner of the tables, whom the migrations run as. The API under test signs in as a user who may read
 * and write rows and no more (`setup.e2e.ts`), so what a test has to do to the tables themselves goes through here.
 *
 *   await asOwner((owner) => owner.$executeRaw`DROP TABLE audit_events_2031_03`);
 */
export async function asOwner<T>(work: (owner: PrismaClient) => Promise<T>): Promise<T> {
  const connectionString = process.env["DATABASE_URL_TEST"];
  if (!connectionString) throw new Error("DATABASE_URL_TEST is required for the e2e tests");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    return await work(owner);
  } finally {
    await owner.$disconnect();
  }
}
