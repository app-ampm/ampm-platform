-- Where a wedding happens (phase 2 slice 1e, D-311): its hotels, each in a role, and the venues outside them.
-- Expand only: two new tables, and one row for each wedding that already names a main hotel, so
-- `wedding_projects.primary_hotel_id` and the list agree from the start. No wedding exists wherever this has
-- been deployed, since the workspace is switched off there. An API from before this migration writes the
-- pointer alone, so a wedding it changes would need its row made again; it reads neither table.
-- The partial unique index keeps one live main hotel to a wedding. It is not expressible in schema.prisma,
-- hence raw SQL.

SET lock_timeout = '5s';

CREATE TYPE "project_hotel_role" AS ENUM ('primary', 'overflow', 'venue_only');

CREATE TABLE "project_hotels" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "hotel_id" UUID NOT NULL,
    "hotel_role" "project_hotel_role" NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "project_hotels_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "external_venues" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "address" TEXT,
    "contact_name" VARCHAR(255),
    "contact_phone" VARCHAR(16),
    "capacity" INTEGER,
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "external_venues_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "external_venues_capacity_not_negative" CHECK ("capacity" >= 0)
);

CREATE UNIQUE INDEX "project_hotels_project_id_hotel_id_key" ON "project_hotels"("project_id", "hotel_id");
CREATE UNIQUE INDEX "project_hotels_project_live_primary_key" ON "project_hotels"("project_id")
    WHERE "hotel_role" = 'primary' AND "deleted_at" IS NULL;
CREATE INDEX "project_hotels_hotel_id_idx" ON "project_hotels"("hotel_id");
CREATE INDEX "project_hotels_deleted_at_idx" ON "project_hotels"("deleted_at");
CREATE INDEX "external_venues_project_id_idx" ON "external_venues"("project_id");
CREATE INDEX "external_venues_deleted_at_idx" ON "external_venues"("deleted_at");

ALTER TABLE "project_hotels" ADD CONSTRAINT "project_hotels_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "project_hotels" ADD CONSTRAINT "project_hotels_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "external_venues" ADD CONSTRAINT "external_venues_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "project_hotels" ("id", "project_id", "hotel_id", "hotel_role", "created_by", "updated_at")
SELECT gen_random_uuid(), "id", "primary_hotel_id", 'primary', "created_by", CURRENT_TIMESTAMP
FROM "wedding_projects"
WHERE "primary_hotel_id" IS NOT NULL AND "deleted_at" IS NULL;
