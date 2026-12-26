import { randomUUID } from "node:crypto";

import type { Client } from "pg";

/*
 * The hundred people of the load test: every role in the share AMPM's own team has it, each on several weddings
 * (AC-34.3).
 */

export interface LoadPerson<Role extends string = LoadRole> {
  readonly id: string;
  readonly role: Role;
  /** What their sign-in names them by. */
  readonly subject: string;
  /** Which weddings are theirs, by their place in the list. */
  readonly weddings: readonly number[];
}

/** How many people hold each role, and on how many weddings each of them is. */
const TEAM = {
  project_manager: { people: 20, weddings: 2 },
  creative: { people: 15, weddings: 6 },
  vendor_coordinator: { people: 15, weddings: 6 },
  hotel_team: { people: 15, weddings: 6 },
  sales: { people: 15, weddings: 6 },
  finance: { people: 15, weddings: 6 },
  super_admin: { people: 5, weddings: 8 },
} as const;

export type LoadRole = keyof typeof TEAM;

const isRole = (key: string): key is LoadRole => key in TEAM;

/** Who the hundred are, over so many weddings; the Project Managers share all of them between them. */
export function loadStaff(weddings: number): readonly LoadPerson[] {
  return Object.entries(TEAM).flatMap(([role, { people, weddings: each }]) =>
    Array.from({ length: isRole(role) ? people : 0 }, (_, index) => ({
      id: randomUUID(),
      role: isRole(role) ? role : "sales",
      subject: `local:load-${role}-${index}`,
      weddings: Array.from({ length: each }, (_unused, step) => (index + step * people) % weddings),
    })),
  );
}

/** Writes them with their role, and puts each on the team of their weddings. */
export async function writeStaff(
  db: Client,
  staff: readonly LoadPerson<string>[],
  weddingIds: readonly string[],
): Promise<void> {
  for (const { id, role, subject, weddings } of staff) {
    await db.query(
      `insert into users (id, user_type, name, email, status, identity_subject, updated_at)
       values ($1, 'staff', $2, $3, 'active', $4, now())`,
      [id, `Load ${role}`, `${subject.replace("local:", "")}@example.com`, subject],
    );
    await db.query(
      `insert into user_roles (user_id, role_id) select $1, id from roles where role_key = $2`,
      [id, role],
    );
    for (const index of new Set(weddings))
      await db.query(
        `insert into project_members (id, project_id, user_id, project_role, status, updated_at)
         values (gen_random_uuid(), $1, $2, $3, 'active', now())`,
        [weddingIds[index], id, role === "project_manager" ? "project_lead" : "staff"],
      );
    if (role === "project_manager")
      await db.query(
        `update wedding_projects set project_lead_user_id = $1 where id = any($2::uuid[])`,
        [id, weddings.map((index) => weddingIds[index])],
      );
  }
}
