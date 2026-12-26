-- Who has left, and what was found (phase 4, slice 6a, TW-45, TW-55, D-424, D-425). Expand only: two new tables, and one
-- more kind of record a photo is of.

SET lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "DepartureOutcome" AS ENUM ('left', 'never_came');

-- CreateEnum
CREATE TYPE "LostItemStatus" AS ENUM ('logged', 'claimed', 'returned', 'disposed');

-- AlterEnum
ALTER TYPE "MediaOwnerType" ADD VALUE 'lost_item';

-- CreateTable
CREATE TABLE "guest_departures" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "guest_id" UUID NOT NULL,
    "outcome" "DepartureOutcome" NOT NULL,
    "noted_at" TIMESTAMPTZ(6) NOT NULL,
    "noted_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "guest_departures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lost_and_found_items" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID,
    "description" VARCHAR(200) NOT NULL,
    "found_location" VARCHAR(120) NOT NULL,
    "found_on" DATE NOT NULL,
    "kept_at" VARCHAR(120),
    "found_by_user_id" UUID NOT NULL,
    "status" "LostItemStatus" NOT NULL DEFAULT 'logged',
    "claimed_by_guest_id" UUID,
    "claimed_by_name" VARCHAR(120),
    "outcome" VARCHAR(300),
    "settled_at" TIMESTAMPTZ(6),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "lost_and_found_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "guest_departures_project_id_idx" ON "guest_departures"("project_id");

-- CreateIndex
CREATE INDEX "guest_departures_guest_id_project_id_idx" ON "guest_departures"("guest_id", "project_id");

-- CreateIndex
CREATE INDEX "guest_departures_noted_by_idx" ON "guest_departures"("noted_by");

-- CreateIndex
CREATE INDEX "lost_and_found_items_project_id_status_idx" ON "lost_and_found_items"("project_id", "status");

-- CreateIndex
CREATE INDEX "lost_and_found_items_function_id_project_id_idx" ON "lost_and_found_items"("function_id", "project_id");

-- CreateIndex
CREATE INDEX "lost_and_found_items_claimed_by_guest_id_project_id_idx" ON "lost_and_found_items"("claimed_by_guest_id", "project_id");

-- CreateIndex
CREATE INDEX "lost_and_found_items_found_by_user_id_idx" ON "lost_and_found_items"("found_by_user_id");

-- CreateIndex
CREATE INDEX "lost_and_found_items_deleted_at_idx" ON "lost_and_found_items"("deleted_at");

-- AddForeignKey
ALTER TABLE "guest_departures" ADD CONSTRAINT "guest_departures_guest_id_project_id_fkey" FOREIGN KEY ("guest_id", "project_id") REFERENCES "guests"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guest_departures" ADD CONSTRAINT "guest_departures_noted_by_fkey" FOREIGN KEY ("noted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_and_found_items" ADD CONSTRAINT "lost_and_found_items_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_and_found_items" ADD CONSTRAINT "lost_and_found_items_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_and_found_items" ADD CONSTRAINT "lost_and_found_items_claimed_by_guest_id_project_id_fkey" FOREIGN KEY ("claimed_by_guest_id", "project_id") REFERENCES "guests"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_and_found_items" ADD CONSTRAINT "lost_and_found_items_found_by_user_id_fkey" FOREIGN KEY ("found_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A guest leaves once; taken back, they may leave again.
CREATE UNIQUE INDEX "guest_departures_once"
  ON "guest_departures" ("guest_id") WHERE "deleted_at" IS NULL;

-- Whose it is, or who took it, is known exactly while it is claimed or returned: a guest or a name, never both.
ALTER TABLE "lost_and_found_items" ADD CONSTRAINT "lost_and_found_items_owner" CHECK (
  num_nonnulls("claimed_by_guest_id", "claimed_by_name")
    = CASE WHEN "status" IN ('claimed', 'returned') THEN 1 ELSE 0 END
);

ALTER TABLE "lost_and_found_items" ADD CONSTRAINT "lost_and_found_items_outcome" CHECK (
  ("outcome" IS NOT NULL) = ("status" = 'disposed')
);

ALTER TABLE "lost_and_found_items" ADD CONSTRAINT "lost_and_found_items_settled" CHECK (
  ("settled_at" IS NOT NULL) = ("status" IN ('returned', 'disposed'))
);
