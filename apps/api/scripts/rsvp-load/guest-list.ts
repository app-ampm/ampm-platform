import { randomUUID } from "node:crypto";

import { newId } from "../../src/db/new-id.js";
import type { Client } from "pg";
import { z } from "zod";

import {
  guestLinkSecret,
  hashGuestLink,
} from "../../src/modules/guests/links/guest-link-secret.js";
import { readWedding, writeCopy } from "../wedding-load/copy-wedding.js";
import { writeStaff, type LoadPerson } from "../wedding-load/staff.js";

/*
 * One wedding with fifteen hundred households, all of them asked to every function and none of them answered yet: more
 * people than the largest wedding AMPM expects (R14), for each of its 1,500 may live alone.
 */

/** A household as its members know themselves: what they open, and by which name and number they are found. */
export interface LoadHousehold {
  readonly secret: string;
  /** Null where the link is the household's own. */
  readonly finds: { readonly name: string; readonly phone: string } | null;
}

export interface LoadGuestList {
  readonly weddingId: string;
  readonly homes: readonly LoadHousehold[];
  readonly team: readonly LoadPerson<string>[];
}

/** So many people to a household, one after the other: 2.4 of them on average. */
const SIZES = [2, 1, 4, 3, 2] as const;
/** Every third household has a link of its own; the others share the wedding's one link, the hardest it can be. */
const OWN_LINK_EVERY = 3;
const DAYS_AHEAD = 60;
const SYLLABLES = ["ka", "ra", "ni", "sha", "mi", "de", "vi", "to", "lu", "pa"] as const;

/** A name of letters alone for each number: "Rakanide". */
const nameOf = (number: number): string => {
  const said = [...String(number).padStart(4, "0")].map((digit) => SYLLABLES[Number(digit)] ?? "");
  const [first = "", ...rest] = said.join("");
  return `${first.toUpperCase()}${rest.join("")}`;
};

/** Writes rows of one table, each with the columns the first of them has. */
async function write(db: Client, table: string, rows: readonly Record<string, unknown>[]) {
  const columns = Object.keys(rows[0] ?? {})
    .map((column) => db.escapeIdentifier(column))
    .join(", ");
  const name = db.escapeIdentifier(table);
  await db.query(
    `insert into ${name} (${columns}, updated_at)
     select ${columns}, now() from jsonb_populate_recordset(null::${name}, $1::jsonb)`,
    [JSON.stringify(rows)],
  );
}

interface Of {
  readonly project_id: string;
}

/** The households with their people, and what each of them is asked to. */
function homesOf(of: Of, count: number, functionIds: readonly string[]) {
  const homes = Array.from({ length: count }, (_, at) => {
    const last = nameOf(at);
    const home = { ...of, id: newId(), name: `${last} family`, side: "both", source: "import" };
    const guests = Array.from({ length: SIZES[at % SIZES.length] ?? 1 }, (_unused, place) => ({
      ...{ ...of, id: newId(), family_group_id: home.id, source: "import", status: "confirmed" },
      ...{ first_name: nameOf(place), last_name: last, age_band: "adult" },
      phone: place === 0 ? `+9190010${String(at).padStart(5, "0")}` : null,
      is_group_primary: place === 0,
    }));
    return { home, guests };
  });
  const asked = homes.flatMap(({ guests }) =>
    guests.flatMap(({ id }) =>
      functionIds.map((functionId) => ({
        ...{ ...of, id: newId(), guest_id: id, function_id: functionId },
        ...{ is_invited: true, status: "no_response" },
      })),
    ),
  );
  return { homes, asked };
}

type WrittenHome = ReturnType<typeof homesOf>["homes"][number];

const idsSchema = z.array(z.object({ id: z.uuid() }));
const idsIn = async (db: Client, sql: string, given: readonly unknown[] = []): Promise<string[]> =>
  idsSchema.parse((await db.query(sql, [...given])).rows).map(({ id }) => id);

/** A copy of the seeded wedding, two months ahead, that asks its guests how they travel and whether they need a room. */
async function writeWedding(db: Client): Promise<string> {
  const [seeded] = await idsIn(db, "select id from wedding_projects where code = 'AMPM-2026-001'");
  if (!seeded) throw new Error("The seeded wedding is missing: run db:seed on this database first");
  await writeCopy(db, await readWedding(db, seeded), 1);
  const [weddingId = ""] = await idsIn(
    db,
    `update wedding_projects set date_from = current_date + $1::int, date_to = current_date + $1::int + 2
     where code = 'LOAD-1' returning id`,
    [DAYS_AHEAD],
  );
  const asks = { asks_travel: true, asks_rooms: true, asks_identity: false };
  const ring = { rsvp_phone: "+919000000000", rsvp_hours: "10:00 to 19:00" };
  await write(db, "wedding_guest_settings", [
    { id: randomUUID(), project_id: weddingId, ...asks, ...ring },
  ]);
  return weddingId;
}

const rsvpTeam = (people: number): LoadPerson<string>[] =>
  Array.from({ length: people }, (_, index) => ({
    ...{ id: randomUUID(), role: "rsvp_team", weddings: [0] },
    subject: `local:load-rsvp-${index}-${randomUUID().slice(0, 8)}`,
  }));

/** Every link there is, by the household whose own it is; the shared one is whoever's has none. */
interface Links {
  readonly shared: string;
  readonly own: ReadonlyMap<string, string>;
}

/** One link for the whole wedding, and one for every third household. */
async function writeLinks(
  db: Client,
  of: Of,
  homeIds: readonly string[],
  key: Buffer,
): Promise<Links> {
  const shared = { ...of, id: randomUUID(), link_scope: "wedding", family_group_id: null };
  const own = homeIds
    .filter((_, at) => at % OWN_LINK_EVERY === 0)
    .map((id) => ({ ...of, id: randomUUID(), link_scope: "household", family_group_id: id }));
  const secretOf = (id: string) => guestLinkSecret(id, key);
  const rows = [shared, ...own].map((link) => ({
    ...link,
    token_hash: hashGuestLink(secretOf(link.id)),
  }));
  await write(db, "rsvp_tokens", rows);
  return {
    shared: secretOf(shared.id),
    own: new Map(own.map((link) => [link.family_group_id, secretOf(link.id)])),
  };
}

/** A household as its members know themselves. */
function asItself({ home, guests: [first] }: WrittenHome, { own, shared }: Links): LoadHousehold {
  const secret = own.get(home.id);
  if (secret) return { secret, finds: null };
  const name = `${first?.first_name} ${first?.last_name}`;
  return { secret: shared, finds: { name, phone: first?.phone ?? "" } };
}

/** Writes the wedding with its guests and their links; a run begins on a fresh database, as each reply is sent once. */
export async function writeGuestList(
  db: Client,
  size: { readonly homes: number; readonly team: number },
  key: Buffer,
): Promise<LoadGuestList> {
  await db.query("begin");
  await db.query("set local session_replication_role = replica");
  const weddingId = await writeWedding(db);
  const of = { project_id: weddingId };
  const functionIds = await idsIn(
    db,
    "select id from functions where project_id = $1 and deleted_at is null and status <> 'cancelled'",
    [weddingId],
  );
  const { homes, asked } = homesOf(of, size.homes, functionIds);
  const families = homes.map(({ home }) => home);
  await write(db, "family_groups", families);
  const people = homes.flatMap(({ guests }) => guests);
  await write(db, "guests", people);
  await write(db, "guest_function_attendance", asked);
  const homeIds = families.map(({ id }) => id);
  const links = await writeLinks(db, of, homeIds, key);
  const team = rsvpTeam(size.team);
  await writeStaff(db, team, [weddingId]);
  await db.query(
    `update configurations set value_json = value_json || '{"weddings": true, "guests": true}' where config_key = 'feature.flags'`,
  );
  await db.query("commit");
  await db.query("analyze");
  return { weddingId, team, homes: homes.map((home) => asItself(home, links)) };
}
