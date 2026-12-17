-- The hotel search view (architecture §4 row 14 and §9, data.md; W5 slice 5a, D-224). Raw SQL, committed
-- and never edited after it runs; Prisma does not model it. Only CLIENT text goes in: the name, brand,
-- the destination and the hotel's own locality, its client description, its live venues' names and
-- descriptions, and its cuisines. Internal fields (name aliases, notes, booking terms) never enter, so a
-- search can never match on them. Reach (status, demo, deleted) stays a filter on `hotels` at query time.
-- `source_stamp` is the newest `updated_at` among the hotels, venues and destinations the view was built
-- from; the API compares it with the sources' newest now to know whether a refresh is due
-- (HotelSearchIndex). Both sides are Prisma's own timestamps, never the database clock, so a difference
-- between the two clocks (or time zones) cannot hide a change.

-- pg_trgm is a trusted extension (PostgreSQL 13+): the database owner may create it.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE MATERIALIZED VIEW "hotel_search" AS
SELECT
  h."id" AS "hotel_id",
  setweight(to_tsvector('english', concat_ws(' ', h."name", h."brand")), 'A')
    || setweight(to_tsvector('english', concat_ws(' ', d."name", d."region", d."state", h."locality", h."city", h."state")), 'B')
    || setweight(to_tsvector('english', concat_ws(' ', v."names", c."names")), 'C')
    || setweight(to_tsvector('english', concat_ws(' ', h."description_client", v."descriptions")), 'D')
    AS "document",
  lower(h."name") AS "name_key",
  lower(concat_ws(' ', h."name", h."brand", d."name", h."locality", h."city", h."state", v."names", c."names"))
    AS "haystack",
  src."stamp" AS "source_stamp"
FROM "hotels" h
CROSS JOIN (
  SELECT GREATEST(
    (SELECT max("updated_at") FROM "hotels"),
    (SELECT max("updated_at") FROM "hotel_venues"),
    (SELECT max("updated_at") FROM "destinations")
  ) AS "stamp"
) src
JOIN "destinations" d ON d."id" = h."destination_id"
LEFT JOIN LATERAL (
  SELECT string_agg(hv."name", ' ') AS "names", string_agg(hv."description", ' ') AS "descriptions"
  FROM "hotel_venues" hv
  WHERE hv."hotel_id" = h."id" AND hv."deleted_at" IS NULL
) v ON true
LEFT JOIN LATERAL (
  SELECT string_agg(cuisine, ' ') AS "names"
  FROM jsonb_array_elements_text(
    CASE WHEN jsonb_typeof(h."cuisines_json") = 'array' THEN h."cuisines_json" ELSE '[]'::jsonb END
  ) AS cuisine
) c ON true
WHERE h."deleted_at" IS NULL;

-- Unique on the hotel: REFRESH ... CONCURRENTLY needs it, and readers are never blocked by a rebuild.
CREATE UNIQUE INDEX "hotel_search_hotel_id_key" ON "hotel_search" ("hotel_id");
CREATE INDEX "hotel_search_document_idx" ON "hotel_search" USING gin ("document");
CREATE INDEX "hotel_search_haystack_trgm_idx" ON "hotel_search" USING gin ("haystack" gin_trgm_ops);
