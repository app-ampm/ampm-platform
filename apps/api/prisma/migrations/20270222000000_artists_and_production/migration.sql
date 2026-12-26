-- Who performs at a function, and what its stage needs (phase 4 slice 1d, TW-64, AC-13.4, D-405). Expand only: two new
-- tables, and one nullable column on `checklist_items` for the thing whose test ticked a check.

SET lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "artist_status" AS ENUM ('enquiry', 'held', 'confirmed', 'performed', 'cancelled');

-- CreateEnum
CREATE TYPE "production_category" AS ENUM ('sound', 'lighting', 'stage', 'led', 'tent', 'props', 'sfx', 'power', 'other');

-- CreateEnum
CREATE TYPE "production_status" AS ENUM ('planned', 'ordered', 'delivered', 'installed', 'tested', 'struck');

-- AlterTable
ALTER TABLE "checklist_items" ADD COLUMN     "done_with_item_id" UUID;

-- CreateTable
CREATE TABLE "artist_bookings" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID NOT NULL,
    "vendor_assignment_id" UUID,
    "performance" VARCHAR(255) NOT NULL,
    "artist_name" VARCHAR(255),
    "starts_at" TIMESTAMPTZ(6),
    "ends_at" TIMESTAMPTZ(6),
    "status" "artist_status" NOT NULL DEFAULT 'enquiry',
    "hospitality" TEXT,
    "travel" TEXT,
    "fee_internal" DECIMAL(14,2),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "artist_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_items" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID NOT NULL,
    "vendor_assignment_id" UUID,
    "category" "production_category" NOT NULL,
    "description" VARCHAR(255) NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "status" "production_status" NOT NULL DEFAULT 'planned',
    "owner_user_id" UUID,
    "checklist_item_id" UUID,
    "ready_by" TIMESTAMPTZ(6),
    "notes" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "production_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "artist_bookings_project_id_idx" ON "artist_bookings"("project_id");

-- CreateIndex
CREATE INDEX "artist_bookings_function_id_project_id_idx" ON "artist_bookings"("function_id", "project_id");

-- CreateIndex
CREATE INDEX "artist_bookings_vendor_assignment_id_project_id_idx" ON "artist_bookings"("vendor_assignment_id", "project_id");

-- CreateIndex
CREATE INDEX "artist_bookings_deleted_at_idx" ON "artist_bookings"("deleted_at");

-- CreateIndex
CREATE INDEX "production_items_project_id_idx" ON "production_items"("project_id");

-- CreateIndex
CREATE INDEX "production_items_function_id_project_id_idx" ON "production_items"("function_id", "project_id");

-- CreateIndex
CREATE INDEX "production_items_vendor_assignment_id_project_id_idx" ON "production_items"("vendor_assignment_id", "project_id");

-- CreateIndex
CREATE INDEX "production_items_owner_user_id_idx" ON "production_items"("owner_user_id");

-- CreateIndex
CREATE INDEX "production_items_checklist_item_id_idx" ON "production_items"("checklist_item_id");

-- CreateIndex
CREATE INDEX "production_items_deleted_at_idx" ON "production_items"("deleted_at");

-- CreateIndex
CREATE INDEX "checklist_items_done_with_item_id_idx" ON "checklist_items"("done_with_item_id");

-- AddForeignKey
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_done_with_item_id_fkey" FOREIGN KEY ("done_with_item_id") REFERENCES "production_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist_bookings" ADD CONSTRAINT "artist_bookings_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist_bookings" ADD CONSTRAINT "artist_bookings_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist_bookings" ADD CONSTRAINT "artist_bookings_vendor_assignment_id_project_id_fkey" FOREIGN KEY ("vendor_assignment_id", "project_id") REFERENCES "vendor_assignments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_items" ADD CONSTRAINT "production_items_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_items" ADD CONSTRAINT "production_items_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_items" ADD CONSTRAINT "production_items_vendor_assignment_id_project_id_fkey" FOREIGN KEY ("vendor_assignment_id", "project_id") REFERENCES "vendor_assignments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_items" ADD CONSTRAINT "production_items_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_items" ADD CONSTRAINT "production_items_checklist_item_id_fkey" FOREIGN KEY ("checklist_item_id") REFERENCES "checklist_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "artist_bookings"
    ADD CONSTRAINT "artist_bookings_slot" CHECK ("ends_at" IS NULL OR ("starts_at" IS NOT NULL AND "ends_at" > "starts_at")),
    ADD CONSTRAINT "artist_bookings_says_who" CHECK ("status" IN ('enquiry', 'cancelled') OR "artist_name" IS NOT NULL OR "vendor_assignment_id" IS NOT NULL),
    ADD CONSTRAINT "artist_bookings_fee_not_negative" CHECK ("fee_internal" >= 0);

ALTER TABLE "production_items"
    ADD CONSTRAINT "production_items_quantity_positive" CHECK ("quantity" > 0);

ALTER TABLE "checklist_items"
    ADD CONSTRAINT "checklist_items_done_with_when_done" CHECK ("done_with_item_id" IS NULL OR "status" = 'done');
