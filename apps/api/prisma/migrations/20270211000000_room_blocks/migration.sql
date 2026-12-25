-- The rooms a hotel holds for a wedding (phase 3 slice 5a, module K, data-model §13, D-382). Expand only: one new table and
-- its enum, empty until AMPM switches the guest list on (`feature.flags.guests`).

SET lock_timeout = '5s';

CREATE TYPE "room_block_status" AS ENUM ('requested', 'held', 'contracted');

CREATE TABLE "room_blocks" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "hotel_id" UUID NOT NULL,
    "room_category_id" UUID NOT NULL,
    "date_from" DATE NOT NULL,
    "date_to" DATE NOT NULL,
    "rooms_blocked" INTEGER NOT NULL,
    "rooms_released" INTEGER NOT NULL DEFAULT 0,
    "release_deadline" DATE,
    "release_reminded_at" TIMESTAMPTZ(6),
    "internal_rate_amount" DECIMAL(14,2),
    "client_rate_amount" DECIMAL(14,2),
    "status" "room_block_status" NOT NULL DEFAULT 'requested',
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "room_blocks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "room_blocks_a_night_at_least" CHECK ("date_to" > "date_from"),
    CONSTRAINT "room_blocks_rooms" CHECK ("rooms_blocked" >= 1 AND "rooms_released" BETWEEN 0 AND "rooms_blocked"),
    CONSTRAINT "room_blocks_back_before_they_come" CHECK ("release_deadline" IS NULL OR "release_deadline" <= "date_from"),
    CONSTRAINT "room_blocks_rates" CHECK (COALESCE("internal_rate_amount", 0) >= 0 AND COALESCE("client_rate_amount", 0) >= 0)
);

CREATE INDEX "room_blocks_project_id_hotel_id_idx" ON "room_blocks"("project_id", "hotel_id");
CREATE INDEX "room_blocks_room_category_id_idx" ON "room_blocks"("room_category_id");
CREATE INDEX "room_blocks_release_deadline_idx" ON "room_blocks"("release_deadline");
CREATE INDEX "room_blocks_deleted_at_idx" ON "room_blocks"("deleted_at");

ALTER TABLE "room_blocks" ADD CONSTRAINT "room_blocks_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "room_blocks" ADD CONSTRAINT "room_blocks_project_id_hotel_id_fkey" FOREIGN KEY ("project_id", "hotel_id") REFERENCES "project_hotels"("project_id", "hotel_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "room_blocks" ADD CONSTRAINT "room_blocks_room_category_id_fkey" FOREIGN KEY ("room_category_id") REFERENCES "hotel_room_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
