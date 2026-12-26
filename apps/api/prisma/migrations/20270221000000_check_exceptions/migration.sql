-- Leave to go live with a required check still open, for a time (phase 4 slice 1b, AC-13.2, D-402). Expand only: nine
-- nullable columns on `checklist_items`, which no released version writes.

SET lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "check_exception_status" AS ENUM ('asked', 'allowed', 'refused', 'ended');

-- AlterTable
ALTER TABLE "checklist_items" ADD COLUMN     "exception_answer" TEXT,
ADD COLUMN     "exception_answered_at" TIMESTAMPTZ(6),
ADD COLUMN     "exception_answered_by" UUID,
ADD COLUMN     "exception_asked_at" TIMESTAMPTZ(6),
ADD COLUMN     "exception_asked_by" UUID,
ADD COLUMN     "exception_cover" TEXT,
ADD COLUMN     "exception_reason" TEXT,
ADD COLUMN     "exception_status" "check_exception_status",
ADD COLUMN     "exception_until" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "checklist_items_exception_asked_by_idx" ON "checklist_items"("exception_asked_by");

-- CreateIndex
CREATE INDEX "checklist_items_exception_answered_by_idx" ON "checklist_items"("exception_answered_by");

-- AddForeignKey
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_exception_asked_by_fkey" FOREIGN KEY ("exception_asked_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_exception_answered_by_fkey" FOREIGN KEY ("exception_answered_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "checklist_items"
    ADD CONSTRAINT "checklist_items_exception_whole" CHECK (num_nonnulls("exception_status", "exception_reason", "exception_cover", "exception_until", "exception_asked_at") IN (0, 5)),
    ADD CONSTRAINT "checklist_items_exception_answered" CHECK (("exception_status" IS NULL OR "exception_status" = 'asked') = ("exception_answered_at" IS NULL) AND ("exception_answered_at" IS NULL) = ("exception_answer" IS NULL)),
    ADD CONSTRAINT "checklist_items_exception_of_open_required" CHECK ("exception_status" IS NULL OR ("is_required" AND "status" IN ('pending', 'blocked')));

-- The five-minute look for exceptions whose time is up.
CREATE INDEX "checklist_items_exception_ends" ON "checklist_items"("exception_until") WHERE "exception_status" = 'allowed' AND "deleted_at" IS NULL;
