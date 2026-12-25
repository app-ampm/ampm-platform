-- How a wedding's guests travel (phase 3 slice 6a, module K, data-model §13, D-386). Expand only: two new tables and
-- three enums, empty until AMPM switches the guest list on (`feature.flags.guests`).

SET lock_timeout = '5s';

CREATE TYPE "travel_direction" AS ENUM ('arrival', 'departure');

CREATE TYPE "travel_mode" AS ENUM ('flight', 'train', 'road');

CREATE TYPE "travel_status" AS ENUM ('planned', 'cancelled');

CREATE TABLE "travel_segments" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "family_group_id" UUID NOT NULL,
    "direction" "travel_direction" NOT NULL,
    "mode" "travel_mode" NOT NULL,
    "number" VARCHAR(20),
    "from_place" VARCHAR(80),
    "to_place" VARCHAR(80),
    "travel_date" DATE NOT NULL,
    "travel_time" TIME(0),
    "needs_pickup" BOOLEAN NOT NULL DEFAULT false,
    "notes" VARCHAR(500),
    "status" "travel_status" NOT NULL DEFAULT 'planned',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "travel_segments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "travel_segment_guests" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "travel_segment_id" UUID NOT NULL,
    "guest_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "travel_segment_guests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "travel_segments_project_id_status_idx" ON "travel_segments"("project_id", "status");

CREATE INDEX "travel_segments_family_group_id_project_id_idx" ON "travel_segments"("family_group_id", "project_id");

CREATE INDEX "travel_segments_deleted_at_idx" ON "travel_segments"("deleted_at");

CREATE UNIQUE INDEX "travel_segments_id_project_id_key" ON "travel_segments"("id", "project_id");

CREATE INDEX "travel_segment_guests_travel_segment_id_project_id_idx" ON "travel_segment_guests"("travel_segment_id", "project_id");

CREATE INDEX "travel_segment_guests_guest_id_project_id_idx" ON "travel_segment_guests"("guest_id", "project_id");

CREATE INDEX "travel_segment_guests_deleted_at_idx" ON "travel_segment_guests"("deleted_at");

CREATE UNIQUE INDEX "travel_segment_guests_travel_segment_id_guest_id_key" ON "travel_segment_guests"("travel_segment_id", "guest_id");

ALTER TABLE "travel_segments" ADD CONSTRAINT "travel_segments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "travel_segments" ADD CONSTRAINT "travel_segments_family_group_id_project_id_fkey" FOREIGN KEY ("family_group_id", "project_id") REFERENCES "family_groups"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "travel_segment_guests" ADD CONSTRAINT "travel_segment_guests_travel_segment_id_project_id_fkey" FOREIGN KEY ("travel_segment_id", "project_id") REFERENCES "travel_segments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "travel_segment_guests" ADD CONSTRAINT "travel_segment_guests_guest_id_project_id_fkey" FOREIGN KEY ("guest_id", "project_id") REFERENCES "guests"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
