-- The hotel information form's files (D-197 §1, docs/planning/hotel-information-form-plan.md §4.5, §6.1 and
-- §6.2, Slice 9): every file a hotel person sends through the form, registered first and then kept as a
-- request-owned document or photo. Media gain the owner type `hotel_info_request`; media and documents
-- gain `intake_file_id`, and their uploader becomes nullable for those files alone (a CHECK), since a
-- hotel person is never a `users` row. Retention class hotel_intake, following the request (D-180).
-- Expand only: two new types, one enum value, one new table with its keys, two nullable columns, two
-- dropped NOT NULLs and two CHECKs. No row changes. The previous API never writes the new value, a null
-- uploader or the new columns, so it serves unchanged, and the new CHECKs hold for every row it writes.
-- Locks, while the previous API still serves: Prisma 7 applies this file one statement at a time, each
-- committing on its own, and the SET below holds for every statement after it, so no statement waits more
-- than 5 seconds for its locks. ADD VALUE takes only its enum type's lock. The new table holds no row, so
-- its keys and CHECKs read nothing; each foreign key holds its parent (a request, or a person) in SHARE
-- ROW EXCLUSIVE for an instant. ADD COLUMN of a nullable column with no default and DROP NOT NULL hold
-- media_assets and documents in ACCESS EXCLUSIVE for an instant, writing no row. Their CHECKs are added
-- NOT VALID, reading no row under that lock, then validated by statements of their own, which read the
-- rows under SHARE UPDATE EXCLUSIVE while reads and writes go on. Their new indexes are built plainly,
-- holding each table in SHARE (writes wait) while it builds: both tables are small. The file uses none of the new enum
-- values, so it also runs by hand as one transaction (PostgreSQL refuses a new enum value before its
-- ALTER TYPE commits).

SET lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "HotelFormFileSlot" AS ENUM ('fact_sheet', 'food_menu', 'beverage_menu', 'floor_plan', 'photo_property', 'photo_room', 'photo_venue', 'photo_dining');

-- CreateEnum
CREATE TYPE "HotelFormFileStatus" AS ENUM ('registered', 'stored', 'rejected', 'removed', 'expired');

-- AlterEnum
ALTER TYPE "MediaOwnerType" ADD VALUE 'hotel_info_request';

-- AlterTable
ALTER TABLE "media_assets" ADD COLUMN     "intake_file_id" UUID,
ALTER COLUMN "uploaded_by" DROP NOT NULL;

-- AlterTable
ALTER TABLE "documents" ADD COLUMN     "intake_file_id" UUID,
ALTER COLUMN "uploaded_by" DROP NOT NULL;

-- CreateTable
CREATE TABLE "hotel_info_request_files" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "slot" "HotelFormFileSlot" NOT NULL,
    "row_id" UUID,
    "original_name" VARCHAR(255) NOT NULL,
    "declared_size_bytes" INTEGER NOT NULL,
    "declared_type" VARCHAR(127),
    "status" "HotelFormFileStatus" NOT NULL DEFAULT 'registered',
    "rejection_reason" VARCHAR(64),
    "detected_type" VARCHAR(127),
    "size_bytes" INTEGER,
    "sha256" VARCHAR(64),
    "replaces_file_id" UUID,
    "document_id" UUID,
    "media_id" UUID,
    "caption" VARCHAR(255),
    "uploaded_by_person_id" UUID NOT NULL,
    "registered_until" TIMESTAMPTZ(6) NOT NULL,
    "content_started_at" TIMESTAMPTZ(6),
    "storage_key" VARCHAR(255),
    "stored_at" TIMESTAMPTZ(6),
    "removed_at" TIMESTAMPTZ(6),
    "removed_by_person_id" UUID,
    "retention_class" VARCHAR(32) NOT NULL DEFAULT 'hotel_intake',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "hotel_info_request_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "hotel_info_request_files_request_id_status_idx" ON "hotel_info_request_files"("request_id", "status");

-- CreateIndex
CREATE INDEX "hotel_info_request_files_status_registered_until_idx" ON "hotel_info_request_files"("status", "registered_until");

-- CreateIndex
CREATE INDEX "hotel_info_request_files_uploaded_by_person_id_idx" ON "hotel_info_request_files"("uploaded_by_person_id");

-- CreateIndex
CREATE INDEX "hotel_info_request_files_removed_by_person_id_idx" ON "hotel_info_request_files"("removed_by_person_id");

-- CreateIndex
CREATE INDEX "hotel_info_request_files_replaces_file_id_idx" ON "hotel_info_request_files"("replaces_file_id");

-- CreateIndex
CREATE INDEX "hotel_info_request_files_document_id_idx" ON "hotel_info_request_files"("document_id");

-- CreateIndex
CREATE INDEX "hotel_info_request_files_media_id_idx" ON "hotel_info_request_files"("media_id");

-- CreateIndex
CREATE INDEX "hotel_info_request_files_deleted_at_idx" ON "hotel_info_request_files"("deleted_at");

-- CreateIndex
CREATE INDEX "media_assets_intake_file_id_idx" ON "media_assets"("intake_file_id");

-- CreateIndex
CREATE INDEX "documents_intake_file_id_idx" ON "documents"("intake_file_id");

-- AddForeignKey
ALTER TABLE "hotel_info_request_files" ADD CONSTRAINT "hotel_info_request_files_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "hotel_info_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hotel_info_request_files" ADD CONSTRAINT "hotel_info_request_files_uploaded_by_person_id_fkey" FOREIGN KEY ("uploaded_by_person_id") REFERENCES "hotel_info_request_people"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hotel_info_request_files" ADD CONSTRAINT "hotel_info_request_files_removed_by_person_id_fkey" FOREIGN KEY ("removed_by_person_id") REFERENCES "hotel_info_request_people"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hotel_info_request_files" ADD CONSTRAINT "hotel_info_request_files_replaces_file_id_fkey" FOREIGN KEY ("replaces_file_id") REFERENCES "hotel_info_request_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The rules of D-197 §1 that the schema cannot express. Postgres CHECK constraints are not expressible in
-- schema.prisma, so `prisma migrate dev` reports them as drift. CI, the tests and production use
-- `prisma migrate deploy`, which applies and enforces them.
-- A room's or a venue's photos name their row, and no other file names one.
ALTER TABLE "hotel_info_request_files"
  ADD CONSTRAINT "hotel_info_request_files_row_by_slot"
  CHECK (("slot" IN ('photo_room', 'photo_venue')) = ("row_id" IS NOT NULL));
-- A file declares a size, and what the checks found is a size and a SHA-256 in hex.
ALTER TABLE "hotel_info_request_files"
  ADD CONSTRAINT "hotel_info_request_files_sizes"
  CHECK ("declared_size_bytes" > 0 AND ("size_bytes" IS NULL OR "size_bytes" > 0)
    AND ("sha256" IS NULL OR "sha256" ~ '^[0-9a-f]{64}$'));
-- A file that was kept (stored, or later removed) carries what the checks found and exactly one of its
-- document or its photo; a file never kept carries neither.
ALTER TABLE "hotel_info_request_files"
  ADD CONSTRAINT "hotel_info_request_files_kept_by_status"
  CHECK (CASE WHEN "status" IN ('stored', 'removed')
    THEN "detected_type" IS NOT NULL AND "size_bytes" IS NOT NULL AND "sha256" IS NOT NULL
      AND "stored_at" IS NOT NULL AND (("document_id" IS NULL) <> ("media_id" IS NULL))
    ELSE "document_id" IS NULL AND "media_id" IS NULL END);
-- A rejection says why, and only a rejection does; a removal says when, and only a removal does.
ALTER TABLE "hotel_info_request_files"
  ADD CONSTRAINT "hotel_info_request_files_reason_by_status"
  CHECK ((("status" = 'rejected') = ("rejection_reason" IS NOT NULL))
    AND (("status" = 'removed') = ("removed_at" IS NOT NULL)));
-- A file is never its own replacement.
ALTER TABLE "hotel_info_request_files"
  ADD CONSTRAINT "hotel_info_request_files_replaces_another"
  CHECK ("replaces_file_id" IS NULL OR "replaces_file_id" <> "id");
-- A photo or a document has an uploader, unless a hotel person sent it through the form (D-197 §1). Added
-- NOT VALID, then validated on their own, so neither table is read under its ACCESS EXCLUSIVE lock.
ALTER TABLE "media_assets"
  ADD CONSTRAINT "media_assets_uploader_or_intake"
  CHECK ("uploaded_by" IS NOT NULL OR "intake_file_id" IS NOT NULL) NOT VALID;
ALTER TABLE "documents"
  ADD CONSTRAINT "documents_uploader_or_intake"
  CHECK ("uploaded_by" IS NOT NULL OR "intake_file_id" IS NOT NULL) NOT VALID;
ALTER TABLE "media_assets" VALIDATE CONSTRAINT "media_assets_uploader_or_intake";
ALTER TABLE "documents" VALIDATE CONSTRAINT "documents_uploader_or_intake";
