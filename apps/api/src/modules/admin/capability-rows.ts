import { capabilityById, type GrantableCapability } from "@ampm/policy";

import type { Prisma } from "../../generated/prisma/client.js";

/** One capability of the code's catalog as its `grantable_capabilities` row. */
export function capabilityRow(capability: GrantableCapability) {
  return {
    capabilityKey: capability.id,
    module: capability.module,
    resource: capability.resource,
    action: capability.action,
    scope: capability.scope,
    conditions: capability.conditions.map((condition) => ({ ...condition })),
    sourceRoles: [...capability.sourceRoles],
    isStaffOnly: capability.isStaffOnly,
    isEscalationLocked: capability.isEscalationLocked,
    label: capability.label,
  };
}

/**
 * The rows a custom role's or a permission set's grants point at, one for each key. The catalog is code
 * and grows with a release, while its table is filled when a server is set up, so a row the table lacks is
 * added here: the grant never waits for somebody to run the seed. A key the catalog does not have is
 * refused, whatever the table holds.
 *
 *   const capabilityIds = await capabilityRowIds(tx, ["tasks.tasks.read:all"]);
 */
export async function capabilityRowIds(
  client: Prisma.TransactionClient,
  keys: readonly string[],
): Promise<string[]> {
  const rows = [...new Set(keys)].map((key) => {
    const capability = capabilityById(key);
    if (!capability) throw new Error(`"${key}" is not in the capability catalog`);
    return capabilityRow(capability);
  });
  if (rows.length === 0) return [];
  await client.grantableCapability.createMany({ data: rows, skipDuplicates: true });
  const found = await client.grantableCapability.findMany({
    where: { capabilityKey: { in: rows.map((row) => row.capabilityKey) } },
    select: { id: true },
  });
  return found.map((row) => row.id);
}
