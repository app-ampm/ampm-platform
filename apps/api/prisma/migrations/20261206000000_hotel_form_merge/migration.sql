-- Slice 10a, the merge on the server (D-198; plan §4.6, §6.1, §6.2). Expand-only: new enum values, nullable
-- columns, two new tables and their keys. Nothing existing is rewritten.

-- CreateEnum
CREATE TYPE "HotelInfoRequestChangeDecision" AS ENUM ('take', 'edit', 'keep', 'create', 'adopt', 'decline', 'record', 'override');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "HotelInfoRequestEventType" ADD VALUE 'channel_confirmed';
ALTER TYPE "HotelInfoRequestEventType" ADD VALUE 'merged';

-- AlterEnum
ALTER TYPE "HotelVerificationSource" ADD VALUE 'hotel_form';

-- AlterTable
ALTER TABLE "hotel_info_request_files" ADD COLUMN     "adopted_at" TIMESTAMPTZ(6),
ADD COLUMN     "declined_at" TIMESTAMPTZ(6);

-- AlterTable
ALTER TABLE "hotel_info_requests" ADD COLUMN     "merge_summary_json" JSONB,
ADD COLUMN     "merged_by" UUID,
ADD COLUMN     "review_draft_json" JSONB,
ADD COLUMN     "review_version" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "hotel_verifications" ADD COLUMN     "request_id" UUID;

-- CreateTable
CREATE TABLE "hotel_info_request_changes" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "hotel_id" UUID NOT NULL,
    "entity_type" VARCHAR(32) NOT NULL,
    "entity_id" UUID,
    "field" VARCHAR(64) NOT NULL,
    "decision" "HotelInfoRequestChangeDecision" NOT NULL,
    "before_json" JSONB,
    "after_json" JSONB,
    "override_reason" TEXT,
    "applied_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "applied_by" UUID NOT NULL,

    CONSTRAINT "hotel_info_request_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hotel_info_request_channel_confirmations" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL,
    "item_key" VARCHAR(64) NOT NULL,
    "value_hash" VARCHAR(64) NOT NULL,
    "method" VARCHAR(32) NOT NULL,
    "note" TEXT,
    "confirmed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_by" UUID NOT NULL,

    CONSTRAINT "hotel_info_request_channel_confirmations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hotel_info_request_changes_request_id_revision_idx" ON "hotel_info_request_changes"("request_id", "revision");

-- CreateIndex
CREATE INDEX "hotel_info_request_changes_hotel_id_applied_at_idx" ON "hotel_info_request_changes"("hotel_id", "applied_at");

-- CreateIndex
CREATE UNIQUE INDEX "hotel_info_request_channel_confirmations_request_id_revisio_key" ON "hotel_info_request_channel_confirmations"("request_id", "revision", "item_key", "value_hash");

-- CreateIndex
CREATE INDEX "hotel_verifications_request_id_idx" ON "hotel_verifications"("request_id");

-- AddForeignKey
ALTER TABLE "hotel_verifications" ADD CONSTRAINT "hotel_verifications_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "hotel_info_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hotel_info_request_changes" ADD CONSTRAINT "hotel_info_request_changes_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "hotel_info_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hotel_info_request_changes" ADD CONSTRAINT "hotel_info_request_changes_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hotel_info_request_channel_confirmations" ADD CONSTRAINT "hotel_info_request_channel_confirmations_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "hotel_info_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A verification from the hotel form names the request it came from, and is never for rates or
-- availability (plan §4.6 Apply 6). The enum value is compared as text: a value added in this migration
-- cannot be used as a literal in the same transaction.
ALTER TABLE "hotel_verifications" ADD CONSTRAINT "hotel_verifications_hotel_form_request" CHECK (("source"::text = 'hotel_form') = ("request_id" IS NOT NULL));
ALTER TABLE "hotel_verifications" ADD CONSTRAINT "hotel_verifications_hotel_form_groups" CHECK ("request_id" IS NULL OR "field_group"::text NOT IN ('rates', 'availability'));
