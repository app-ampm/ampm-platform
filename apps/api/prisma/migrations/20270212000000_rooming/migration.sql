-- Who sleeps in which room (phase 3 slice 5b, module K, data-model §13, D-383). Expand only: three new tables and two
-- enums, empty until AMPM switches the guest list on (`feature.flags.guests`).

SET lock_timeout = '5s';

CREATE TYPE "room_allocation_status" AS ENUM ('requested', 'proposed', 'confirmed', 'checked_in', 'checked_out', 'cancelled');

CREATE TYPE "room_need" AS ENUM ('unknown', 'yes', 'no');

CREATE TABLE "room_allocations" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "hotel_id" UUID NOT NULL,
    "room_category_id" UUID NOT NULL,
    "wing" VARCHAR(60),
    "floor" VARCHAR(60),
    "room_number" VARCHAR(20),
    "check_in_date" DATE NOT NULL,
    "check_out_date" DATE NOT NULL,
    "extra_beds" INTEGER NOT NULL DEFAULT 0,
    "is_step_free" BOOLEAN NOT NULL DEFAULT false,
    "is_apart" BOOLEAN NOT NULL DEFAULT false,
    "kept_for" VARCHAR(100),
    "notes" TEXT,
    "status" "room_allocation_status" NOT NULL DEFAULT 'proposed',
    "allocated_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "room_allocations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "room_allocation_occupants" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "room_allocation_id" UUID NOT NULL,
    "guest_id" UUID NOT NULL,
    "is_primary_occupant" BOOLEAN NOT NULL DEFAULT false,
    "dropped_told_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "room_allocation_occupants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "household_stays" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "family_group_id" UUID NOT NULL,
    "needs_room" "room_need" NOT NULL DEFAULT 'unknown',
    "wishes" VARCHAR(500),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "household_stays_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "room_allocations_project_id_status_idx" ON "room_allocations"("project_id", "status");

CREATE INDEX "room_allocations_project_id_hotel_id_idx" ON "room_allocations"("project_id", "hotel_id");

CREATE INDEX "room_allocations_room_category_id_idx" ON "room_allocations"("room_category_id");

CREATE INDEX "room_allocations_deleted_at_idx" ON "room_allocations"("deleted_at");

CREATE UNIQUE INDEX "room_allocations_id_project_id_key" ON "room_allocations"("id", "project_id");

CREATE INDEX "room_allocation_occupants_room_allocation_id_project_id_idx" ON "room_allocation_occupants"("room_allocation_id", "project_id");

CREATE INDEX "room_allocation_occupants_guest_id_project_id_idx" ON "room_allocation_occupants"("guest_id", "project_id");

CREATE INDEX "room_allocation_occupants_deleted_at_idx" ON "room_allocation_occupants"("deleted_at");

CREATE UNIQUE INDEX "room_allocation_occupants_room_allocation_id_guest_id_key" ON "room_allocation_occupants"("room_allocation_id", "guest_id");

CREATE INDEX "household_stays_project_id_idx" ON "household_stays"("project_id");

CREATE INDEX "household_stays_deleted_at_idx" ON "household_stays"("deleted_at");

CREATE UNIQUE INDEX "household_stays_family_group_id_project_id_key" ON "household_stays"("family_group_id", "project_id");

ALTER TABLE "room_allocations" ADD CONSTRAINT "room_allocations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "room_allocations" ADD CONSTRAINT "room_allocations_project_id_hotel_id_fkey" FOREIGN KEY ("project_id", "hotel_id") REFERENCES "project_hotels"("project_id", "hotel_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "room_allocations" ADD CONSTRAINT "room_allocations_room_category_id_fkey" FOREIGN KEY ("room_category_id") REFERENCES "hotel_room_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "room_allocation_occupants" ADD CONSTRAINT "room_allocation_occupants_room_allocation_id_project_id_fkey" FOREIGN KEY ("room_allocation_id", "project_id") REFERENCES "room_allocations"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "room_allocation_occupants" ADD CONSTRAINT "room_allocation_occupants_guest_id_project_id_fkey" FOREIGN KEY ("guest_id", "project_id") REFERENCES "guests"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "household_stays" ADD CONSTRAINT "household_stays_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "household_stays" ADD CONSTRAINT "household_stays_family_group_id_project_id_fkey" FOREIGN KEY ("family_group_id", "project_id") REFERENCES "family_groups"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "room_allocations" ADD CONSTRAINT "room_allocations_a_night_at_least" CHECK ("check_out_date" > "check_in_date");
ALTER TABLE "room_allocations" ADD CONSTRAINT "room_allocations_extra_beds" CHECK ("extra_beds" >= 0);
ALTER TABLE "room_allocations" ADD CONSTRAINT "room_allocations_kept_for_somebody" CHECK ("kept_for" IS NULL OR "kept_for" <> '');
-- A room is booked under one person at most.
CREATE UNIQUE INDEX "room_allocation_occupants_one_primary" ON "room_allocation_occupants"("room_allocation_id") WHERE "is_primary_occupant" AND "deleted_at" IS NULL;
