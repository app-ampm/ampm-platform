-- A guest's identity document (phase 3 slice 7a, module J, data-model §16, AC-10.9, D-392). Expand only: a new table, a
-- permission nobody has, and a question no wedding asks.

SET lock_timeout = '5s';

CREATE TYPE "identity_document_kind" AS ENUM ('passport', 'voter_id', 'driving_licence', 'other');
CREATE TYPE "identity_document_purpose" AS ENUM ('hotel_checkin', 'visa', 'travel');

ALTER TYPE "DocumentType" ADD VALUE 'identity';

ALTER TABLE "project_members" ADD COLUMN "can_read_identity" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "wedding_guest_settings" ADD COLUMN "asks_identity" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "identity_documents" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "guest_id" UUID NOT NULL,
    "document_type" "identity_document_kind" NOT NULL,
    "other_name" VARCHAR(60),
    "masked_reference" VARCHAR(4) NOT NULL,
    "issuing_country" VARCHAR(60),
    "expiry_date" DATE,
    "file_document_id" UUID,
    "purpose" "identity_document_purpose" NOT NULL DEFAULT 'hotel_checkin',
    "consent_at" TIMESTAMPTZ(6) NOT NULL,
    "consent_notice" VARCHAR(64),
    "received_at" TIMESTAMPTZ(6),
    "collected_by" UUID,
    "retention_until" DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "identity_documents_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "identity_documents_file_document_id_key" ON "identity_documents"("file_document_id");
CREATE INDEX "identity_documents_guest_id_project_id_idx" ON "identity_documents"("guest_id", "project_id");
CREATE INDEX "identity_documents_project_id_idx" ON "identity_documents"("project_id");
CREATE INDEX "identity_documents_retention_until_idx" ON "identity_documents"("retention_until");
CREATE INDEX "identity_documents_deleted_at_idx" ON "identity_documents"("deleted_at");

ALTER TABLE "identity_documents" ADD CONSTRAINT "identity_documents_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- The pair, so that a document is only of a guest of its own wedding.
ALTER TABLE "identity_documents" ADD CONSTRAINT "identity_documents_guest_id_project_id_fkey"
    FOREIGN KEY ("guest_id", "project_id") REFERENCES "guests"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "identity_documents" ADD CONSTRAINT "identity_documents_file_document_id_fkey"
    FOREIGN KEY ("file_document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Four characters of its number and never more (A-8), and a name only for a kind AMPM has none for.
ALTER TABLE "identity_documents" ADD CONSTRAINT "identity_documents_masked_reference_check"
    CHECK ("masked_reference" ~ '^[A-Z0-9]{4}$');
ALTER TABLE "identity_documents" ADD CONSTRAINT "identity_documents_other_name_check"
    CHECK (("document_type" = 'other') = ("other_name" IS NOT NULL));
-- It has a file, and a day it may go, only once that file has come.
ALTER TABLE "identity_documents" ADD CONSTRAINT "identity_documents_received_at_check"
    CHECK ("received_at" IS NOT NULL OR ("file_document_id" IS NULL AND "retention_until" IS NULL));

-- A guest has one document, and one on its way beside it.
CREATE UNIQUE INDEX "identity_documents_one_kept" ON "identity_documents"("guest_id")
    WHERE "deleted_at" IS NULL AND "received_at" IS NOT NULL;
CREATE UNIQUE INDEX "identity_documents_one_waiting" ON "identity_documents"("guest_id")
    WHERE "deleted_at" IS NULL AND "received_at" IS NULL;

-- A guest who sends one has no login, so its file has no uploader: the document it belongs to says who sent it. Added
-- NOT VALID, then validated on its own, so the table is not read under its ACCESS EXCLUSIVE lock.
ALTER TABLE "documents" DROP CONSTRAINT "documents_uploader_or_intake";
ALTER TABLE "documents" ADD CONSTRAINT "documents_uploader_or_intake"
    CHECK ("uploaded_by" IS NOT NULL OR "intake_file_id" IS NOT NULL OR "owner_type" = 'identity_document') NOT VALID;
ALTER TABLE "documents" VALIDATE CONSTRAINT "documents_uploader_or_intake";
