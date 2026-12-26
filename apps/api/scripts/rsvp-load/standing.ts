import { guestHeadcount, type RsvpReplyRequestInput } from "@ampm/core";
import type { Client } from "pg";
import { z } from "zod";

import { ask, type Caller } from "../load/answers.js";

/** How many come to each function, by its id. */
type Coming = ReadonlyMap<string, number>;

/** What the guests themselves said. */
export function comingOf(replies: readonly RsvpReplyRequestInput[]): Coming {
  const coming = new Map<string, number>();
  for (const { functionId, isComing } of replies.flatMap(({ guests }) =>
    guests.flatMap(({ answers }) => answers),
  ))
    coming.set(functionId, (coming.get(functionId) ?? 0) + (isComing ? 1 : 0));
  return coming;
}

const countSchema = z.array(z.object({ count: z.int() })).length(1);

/** Whether the team reads the numbers its guests gave, and the database holds each of them once. */
export async function faultsOf(
  db: Client,
  { weddingId, replies }: { weddingId: string; replies: readonly RsvpReplyRequestInput[] },
  caller: Caller,
): Promise<string[]> {
  const path = `/projects-admin/weddings/${weddingId}/guests/headcount`;
  const { body } = await ask({ path }, caller);
  const { functions } = z.object({ data: guestHeadcount }).parse(body).data;
  const said = comingOf(replies);
  const faults = functions
    .filter(({ id, coming, noReply }) => coming !== (said.get(id) ?? 0) || noReply !== 0)
    .map(({ name, id, coming, noReply }) => {
      return `${name}: ${coming} coming and ${noReply} silent, where ${said.get(id) ?? 0} said yes`;
    });
  const count = async (sql: string) =>
    countSchema.parse((await db.query(sql, [weddingId])).rows)[0]?.count ?? 0;
  const kept = await count(
    "select count(*)::int as count from rsvp_responses where project_id = $1",
  );
  if (kept !== replies.length) faults.push(`${kept} replies are kept, of ${replies.length} sent`);
  const twice = await count(
    `select count(*)::int as count from (
       select family_group_id from rsvp_responses where project_id = $1 group by 1 having count(*) > 1
       union all select guest_id from guest_function_attendance where project_id = $1
       group by guest_id, function_id having count(*) > 1
       union all select family_group_id from travel_segments where project_id = $1 and deleted_at is null
       group by family_group_id, direction having count(*) > 1) twice`,
  );
  if (twice > 0) faults.push(`${twice} rows are there twice`);
  return faults;
}
