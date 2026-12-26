/* The day itself of Rhea's wedding (phase 4): its checks, its stage, its run of show, its roster, what went wrong and
 * what was found. */
import type { PrismaClient } from "../src/generated/prisma/client.js";
import { seedWeddingIncidents } from "./seed-wedding-incidents.js";
import { seedWeddingLostProperty } from "./seed-wedding-lost-property.js";
import { seedWeddingProduction } from "./seed-wedding-production.js";
import { seedWeddingReadiness } from "./seed-wedding-readiness.js";
import { seedWeddingRoster } from "./seed-wedding-roster.js";
import { seedWeddingRunOfShow } from "./seed-wedding-run-of-show.js";
import type { SeedWedding } from "./seed-wedding.js";

/** Seeds it; run after the wedding's functions, its team and its vendors. */
export async function seedWeddingDay(prisma: PrismaClient, wedding: SeedWedding): Promise<void> {
  await seedWeddingReadiness(prisma, wedding);
  await seedWeddingProduction(prisma, wedding);
  await seedWeddingRunOfShow(prisma, wedding);
  await seedWeddingRoster(prisma, wedding);
  await seedWeddingIncidents(prisma, wedding);
  await seedWeddingLostProperty(prisma, wedding);
}
