import type { Prisma } from "../src/generated/prisma/client.js";
import type { PrismaService } from "../src/db/prisma.service.js";

/**
 * Takes a test's own events out of the history again. The database refuses that to everybody (AC-21.2), so the refusal is
 * lifted for this one transaction, which only the owner of the table can do.
 *
 *   await removeAuditEvents(prisma, { where: { entityId: { in: ids } } });
 */
export async function removeAuditEvents(
  prisma: PrismaService,
  args: { readonly where: Prisma.AuditEventWhereInput },
): Promise<void> {
  await prisma.$transaction([
    prisma.$executeRaw`ALTER TABLE audit_events DISABLE TRIGGER audit_events_append_only`,
    prisma.auditEvent.deleteMany(args),
    prisma.$executeRaw`ALTER TABLE audit_events ENABLE TRIGGER audit_events_append_only`,
  ]);
}
