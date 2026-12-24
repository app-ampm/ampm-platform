import type { NestExpressApplication } from "@nestjs/platform-express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { seedReference } from "../prisma/seed-reference.js";
import { PrismaService } from "../src/db/prisma.service.js";
import { startApi } from "./start-api.js";

const FORMER_ROLE = "custom_seed_reference_e2e";
const HELD = "e2e.renamed_since.read:all";
const UNHELD = "e2e.dropped_since.read:all";

/** The reference data runs again on a database people already use (D-141): it tidies, and never breaks. */
describe("Reference data on a database in use (e2e)", () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  async function removeFixtures(): Promise<void> {
    await prisma.roleGrant.deleteMany({ where: { role: { roleKey: FORMER_ROLE } } });
    await prisma.role.deleteMany({ where: { roleKey: FORMER_ROLE } });
    await prisma.grantableCapability.deleteMany({
      where: { capabilityKey: { in: [HELD, UNHELD] } },
    });
  }

  /** A capability an earlier release had and this one does not. */
  const formerCapability = (capabilityKey: string) =>
    prisma.grantableCapability.create({
      data: {
        capabilityKey,
        module: "e2e",
        resource: "former",
        action: "read",
        scope: "all",
        conditions: [],
        sourceRoles: [],
        label: "Read a former thing",
      },
    });

  beforeAll(async () => {
    ({ app } = await startApi());
    prisma = app.get(PrismaService);
    await removeFixtures();
  });

  afterAll(async () => {
    await removeFixtures();
    await app.close();
  });

  it("drops a capability the catalog no longer has, but not from under a role that holds it", async () => {
    const held = await formerCapability(HELD);
    await formerCapability(UNHELD);
    const role = await prisma.role.create({ data: { roleKey: FORMER_ROLE, name: "From before" } });
    await prisma.roleGrant.create({ data: { roleId: role.id, grantableCapabilityId: held.id } });

    await seedReference(prisma);

    const left = await prisma.grantableCapability.findMany({
      where: { capabilityKey: { in: [HELD, UNHELD] } },
      select: { capabilityKey: true },
    });
    expect(left).toEqual([{ capabilityKey: HELD }]);
  });
});
