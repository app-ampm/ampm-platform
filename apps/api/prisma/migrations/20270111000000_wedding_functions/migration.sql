-- A wedding's functions and the programme of each (phase 2 slice 1f, data-model §8). Expand only: three new
-- tables that nothing before this migration reads. The kinds of function are planted here rather than by the
-- seed, so every environment has them once it has the table; the Super Admin keeps them from then on.
-- A time of day has no zone: it is the clock where the wedding is (`wedding_projects.timezone`), and an end
-- earlier than its start is the next morning's, so no CHECK puts the two in order (core `endsAfter` does).

SET lock_timeout = '5s';

CREATE TYPE "function_venue_kind" AS ENUM ('hotel_venue', 'external_venue', 'tbd');
CREATE TYPE "function_status" AS ENUM ('planned', 'confirmed', 'cancelled');
CREATE TYPE "function_readiness_status" AS ENUM ('not_started', 'in_progress', 'blocked', 'ready', 'live', 'completed');

CREATE TABLE "function_types" (
    "id" UUID NOT NULL,
    "type_key" VARCHAR(64) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "function_types_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "functions" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_type_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "function_date" DATE NOT NULL,
    "start_time" TIME(0),
    "end_time" TIME(0),
    "venue_kind" "function_venue_kind" NOT NULL DEFAULT 'tbd',
    "hotel_venue_id" UUID,
    "external_venue_id" UUID,
    "guest_estimate" INTEGER,
    "theme" VARCHAR(255),
    "dress_code" VARCHAR(255),
    "status" "function_status" NOT NULL DEFAULT 'planned',
    "cancelled_at" TIMESTAMPTZ(6),
    "readiness_status" "function_readiness_status" NOT NULL DEFAULT 'not_started',
    "logistics_notes" TEXT,
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "functions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "functions_venue_of_its_kind" CHECK (
        ("hotel_venue_id" IS NOT NULL) = ("venue_kind" = 'hotel_venue')
        AND ("external_venue_id" IS NOT NULL) = ("venue_kind" = 'external_venue')
    ),
    CONSTRAINT "functions_end_has_a_start" CHECK (
        "end_time" IS NULL OR ("start_time" IS NOT NULL AND "end_time" <> "start_time")
    ),
    CONSTRAINT "functions_guest_estimate_not_negative" CHECK ("guest_estimate" >= 0),
    CONSTRAINT "functions_cancelled_with_its_date" CHECK (("status" = 'cancelled') = ("cancelled_at" IS NOT NULL))
);

CREATE TABLE "function_programme_items" (
    "id" UUID NOT NULL,
    "function_id" UUID NOT NULL,
    "start_time" TIME(0) NOT NULL,
    "end_time" TIME(0),
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "client_visible" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "function_programme_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "function_programme_items_end_not_its_start" CHECK ("end_time" <> "start_time")
);

CREATE UNIQUE INDEX "function_types_type_key_key" ON "function_types"("type_key");
CREATE INDEX "function_types_deleted_at_idx" ON "function_types"("deleted_at");
CREATE INDEX "functions_project_id_function_date_idx" ON "functions"("project_id", "function_date");
CREATE INDEX "functions_function_type_id_idx" ON "functions"("function_type_id");
CREATE INDEX "functions_hotel_venue_id_idx" ON "functions"("hotel_venue_id");
CREATE INDEX "functions_external_venue_id_idx" ON "functions"("external_venue_id");
CREATE INDEX "functions_deleted_at_idx" ON "functions"("deleted_at");
CREATE INDEX "function_programme_items_function_id_idx" ON "function_programme_items"("function_id");
CREATE INDEX "function_programme_items_deleted_at_idx" ON "function_programme_items"("deleted_at");

ALTER TABLE "functions" ADD CONSTRAINT "functions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "functions" ADD CONSTRAINT "functions_function_type_id_fkey" FOREIGN KEY ("function_type_id") REFERENCES "function_types"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "functions" ADD CONSTRAINT "functions_hotel_venue_id_fkey" FOREIGN KEY ("hotel_venue_id") REFERENCES "hotel_venues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "functions" ADD CONSTRAINT "functions_external_venue_id_fkey" FOREIGN KEY ("external_venue_id") REFERENCES "external_venues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "function_programme_items" ADD CONSTRAINT "function_programme_items_function_id_fkey" FOREIGN KEY ("function_id") REFERENCES "functions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "function_types" ("id", "type_key", "name", "sort_order", "updated_at") VALUES
    (gen_random_uuid(), 'mehendi', 'Mehendi', 1, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'haldi', 'Haldi', 2, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'sangeet', 'Sangeet', 3, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'ceremony', 'Wedding ceremony', 4, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'reception', 'Reception', 5, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'brunch', 'Brunch', 6, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'other', 'Other', 7, CURRENT_TIMESTAMP)
ON CONFLICT ("type_key") DO NOTHING;
