import type { NestExpressApplication } from "@nestjs/platform-express";
import type { DemoCatalogueLimits } from "@ampm/core";

import { PrismaService } from "../src/db/prisma.service.js";
import { ConfigService } from "../src/modules/admin/config/config.service.js";

const KEY = "demo.catalogue";

/** Limits no fixture reaches: for a suite that puts hotels in the demo while testing something else. */
export const ROOMY_DEMO: DemoCatalogueLimits = { maxDestinations: 20, maxHotelsPerDestination: 10 };

/**
 * Sets configuration `demo.catalogue` for this suite, or with null puts back the registry's baseline
 * (D-207). The seeded demo already fills the baseline's three destinations, so a suite that adds a demo
 * hotel through the API raises the limits in `beforeAll` and restores them in `afterAll` (the e2e files
 * run one at a time).
 *
 *   await setDemoLimits(app, ROOMY_DEMO);
 */
export async function setDemoLimits(
  app: NestExpressApplication,
  limits: DemoCatalogueLimits | null,
): Promise<void> {
  const prisma = app.get(PrismaService);
  if (limits) {
    await prisma.configuration.upsert({
      where: { configKey: KEY },
      create: { configKey: KEY, valueJson: { ...limits } },
      update: { valueJson: { ...limits } },
    });
  } else {
    await prisma.configuration.deleteMany({ where: { configKey: KEY } });
  }
  app.get(ConfigService).invalidate(KEY);
}
