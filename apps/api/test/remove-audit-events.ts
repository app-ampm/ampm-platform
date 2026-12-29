import type { Prisma } from "../src/generated/prisma/client.js";
import { asOwner } from "./as-owner.js";

/**
 * Takes a test's own events out of the history again. The database refuses that to everybody (AC-21.2), so the refusal is
 * lifted for this one transaction, which only the owner of the table can do.
 *
 *   await removeAuditEvents({ where: { entityId: { in: ids } } });
 */
export async function removeAuditEvents(args: {
  readonly where: Prisma.AuditEventWhereInput;
}): Promise<void> {
  await asOwner((owner) =>
    owner.$transaction([
      owner.$executeRaw`ALTER TABLE audit_events DISABLE TRIGGER audit_events_append_only`,
      owner.auditEvent.deleteMany(args),
      owner.$executeRaw`ALTER TABLE audit_events ENABLE TRIGGER audit_events_append_only`,
    ]),
  );
}
