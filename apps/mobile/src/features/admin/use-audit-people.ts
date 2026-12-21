import { useMe, useStaffUsers } from "@ampm/api-client";

import type { AuditPeople } from "./audit-log.format";

/**
 * The names behind the history's ids: the reader, and the team as the directory lists it. A client stays
 * unnamed: the history holds only an id, and the server sends no name with it.
 *
 *   const people = useAuditPeople();
 *   auditWho(event, people) // "Eva Menon"
 */
export function useAuditPeople(): AuditPeople {
  const me = useMe().data?.principal;
  const staff = useStaffUsers({ limit: 100 }).data?.items ?? [];
  const names = new Map(staff.map((person) => [person.id, person.name]));
  if (me) names.set(me.userId, me.name);
  return { me: me?.userId, names };
}
