-- Slice 11a, rooms, venues and photos in the merge (D-200; plan §4.6, §6.2). Expand-only: two new enums,
-- three nullable columns, an index and a CHECK that every existing row (all null) already meets.

-- CreateEnum
CREATE TYPE "MediaPurpose" AS ENUM ('property', 'room', 'venue', 'dining', 'floor_plan', 'amenity', 'other');

-- CreateEnum
CREATE TYPE "MediaSubjectType" AS ENUM ('room', 'venue');

-- AlterTable
ALTER TABLE "media_assets" ADD COLUMN     "purpose" "MediaPurpose",
ADD COLUMN     "subject_id" UUID,
ADD COLUMN     "subject_type" "MediaSubjectType";

-- CreateIndex
CREATE INDEX "media_assets_subject_id_idx" ON "media_assets"("subject_id");

-- A subject goes with its kind of purpose only: a room photo names a room, a venue photo a venue.
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_subject_fit" CHECK (
  ("subject_type" IS NULL) = ("subject_id" IS NULL)
  AND ("subject_type" IS NULL OR "subject_type"::text = "purpose"::text)
);
