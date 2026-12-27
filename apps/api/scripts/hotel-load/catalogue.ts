import type { Client } from "pg";

import { idsIn } from "../load/rows.js";

/*
 * The catalogue the hotel load test looks through: five hundred invented hotels in twenty places, as full as AMPM's own,
 * and the clients with a running plan who look (AC-34.1).
 */

const HOTELS = 500;
const PLACES = 20;

export interface HotelLoad {
  readonly destinations: readonly string[];
  readonly hotels: readonly string[];
  /** What each client's sign-in names them by. */
  readonly subjects: readonly string[];
}

const PLACES_SQL = `
  insert into destinations (id, name, slug, country, status, public_visible, updated_at)
  select gen_random_uuid(), 'Load Place ' || n, 'load-place-' || n, 'India', 'active', true, now()
  from generate_series(1, $1::int) n`;

const HOTELS_SQL = `
  insert into hotels (id, destination_id, name, slug, brand, star_category, city, state, status, total_rooms,
    description_client, last_verified_at, updated_at)
  select gen_random_uuid(), d.id, 'Load Palace ' || n, 'load-hotel-' || n, 'Brand ' || n % 12,
    (3 + n % 3) || ' star', 'City ' || n % 40, 'Rajasthan', 'active', 40 + n % 260,
    repeat('A lakeside palace with lawns for a long wedding. ', 8), now() - make_interval(days => n % 200), now()
  from generate_series(1, $1::int) n join destinations d on d.slug = 'load-place-' || (1 + n % $2::int)`;

/** What every hotel has several of: five kinds of room, six venues, eight pictures and a card of eight rates. */
const PARTS_SQL = [
  `insert into hotel_room_categories (id, hotel_id, name, room_count, max_occupancy, size_sqm, updated_at)
   select gen_random_uuid(), h.id, 'Room ' || n, 10 + n, 2 + n % 3, 30 + n * 5, now()
   from hotels h cross join generate_series(1, 5) n where h.slug like 'load-hotel-%'`,
  `insert into hotel_venues (id, hotel_id, name, venue_type, setting, is_indoor, area_sqm, capacity_banquet,
     capacity_reception, updated_at)
   select gen_random_uuid(), h.id, 'Venue ' || n, 'lawn', 'outdoor', false, 200 * n, 100 * n, 150 * n, now()
   from hotels h cross join generate_series(1, 6) n where h.slug like 'load-hotel-%'`,
  `insert into media_assets (id, owner_type, owner_id, kind, storage_key, mime_type, size_bytes, scan_status,
     visibility, rights_status, sort_order, uploaded_by, updated_at)
   select gen_random_uuid(), 'hotel', h.id, 'image', 'load/' || h.id || '/' || n, 'image/jpeg', 1000, 'clean',
     'client', 'owned', n, u.id, now()
   from hotels h cross join generate_series(1, 8) n join users u on u.identity_subject = 'local:admin'
   where h.slug like 'load-hotel-%'`,
  `insert into hotel_rate_cards (id, hotel_id, name, status, updated_at)
   select gen_random_uuid(), h.id, 'Season', 'verified', now() from hotels h where h.slug like 'load-hotel-%'`,
  `insert into hotel_rate_items (id, rate_card_id, item_type, amount, unit, client_visible, updated_at)
   select gen_random_uuid(), c.id, 'per_plate_veg', 1500 + n * 100, 'per_plate', n % 2 = 0, now()
   from hotel_rate_cards c join hotels h on h.id = c.hotel_id cross join generate_series(1, 8) n
   where h.slug like 'load-hotel-%'`,
];

const CLIENTS_SQL = [
  `insert into users (id, user_type, name, email, status, identity_subject, updated_at)
   select gen_random_uuid(), 'client', 'Load Client ' || n, 'load-client-' || n || '@example.com', 'active',
     'local:load-client-' || n, now() from generate_series(1, $1::int) n`,
  `insert into client_accounts (id, name, status, wedding_details_at, updated_at)
   select gen_random_uuid(), 'Load Client ' || n, 'active', now(), now() from generate_series(1, $1::int) n`,
  `insert into account_contacts (id, account_id, name, relation, user_id, updated_at)
   select gen_random_uuid(), a.id, a.name, 'primary', u.id, now()
   from client_accounts a join users u on u.name = a.name and u.identity_subject like 'local:load-client-%'
   where $1::int > 0`,
  `insert into subscriptions (id, account_id, plan_id, status, starts_at, ends_at, updated_at)
   select gen_random_uuid(), a.id, p.id, 'active', now(), now() + interval '30 days', now()
   from client_accounts a join plans p on p.plan_key = 'discovery'
   where a.name like 'Load Client %' and $1::int > 0`,
];

/**
 * Writes the hotels and the clients once, and finds them again on a later run.
 *
 * @example
 * const { hotels, subjects } = await prepareHotels(db, 100);
 */
export async function prepareHotels(db: Client, people: number): Promise<HotelLoad> {
  const hotels = () =>
    idsIn(db, `select id from hotels where slug like 'load-hotel-%' order by slug`);
  if ((await hotels()).length !== HOTELS) {
    await db.query("begin");
    await db.query(PLACES_SQL, [PLACES]);
    await db.query(HOTELS_SQL, [HOTELS, PLACES]);
    for (const sql of PARTS_SQL) await db.query(sql);
    for (const sql of CLIENTS_SQL) await db.query(sql, [people]);
    await db.query("commit");
    await db.query("analyze");
  }
  return {
    hotels: await hotels(),
    destinations: await idsIn(
      db,
      `select id from destinations where slug like 'load-place-%' order by slug`,
    ),
    subjects: Array.from({ length: people }, (_, index) => `local:load-client-${index + 1}`),
  };
}
