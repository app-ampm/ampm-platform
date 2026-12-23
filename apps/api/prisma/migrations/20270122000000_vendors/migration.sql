-- AMPM's vendors (phase 2 slice 4a, module H, data-model §10, D-328): what they do, who they are and when they are
-- free. Expand only: four new tables. The document type is the paper that says where a vendor is paid, and nothing
-- here uses it yet.

SET lock_timeout = '5s';

ALTER TYPE "DocumentType" ADD VALUE 'bank_details';

CREATE TYPE "vendor_status" AS ENUM ('prospective', 'active', 'preferred', 'inactive', 'blacklisted');
CREATE TYPE "vendor_availability_status" AS ENUM ('available', 'tentative', 'booked', 'unavailable');

CREATE TABLE "vendor_categories" (
    "id" UUID NOT NULL,
    "category_key" VARCHAR(64) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "vendor_categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "vendors" (
    "id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "status" "vendor_status" NOT NULL DEFAULT 'prospective',
    "primary_category_id" UUID NOT NULL,
    "description_client" TEXT,
    "website" VARCHAR(255),
    "instagram_handle" VARCHAR(30),
    "base_city" VARCHAR(255),
    "service_area" VARCHAR(255),
    "gstin" VARCHAR(15),
    "contact_name" VARCHAR(255),
    "phone" VARCHAR(32),
    "email" VARCHAR(255),
    "internal_rating" SMALLINT,
    "internal_notes" TEXT,
    "bank_details_document_id" UUID,
    "onboarded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "vendors_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vendors_rated_one_to_five" CHECK ("internal_rating" BETWEEN 1 AND 5),
    CONSTRAINT "vendors_onboarded_once_worked_with" CHECK ("status" NOT IN ('active', 'preferred') OR "onboarded_at" IS NOT NULL)
);

CREATE TABLE "vendor_category_links" (
    "id" UUID NOT NULL,
    "vendor_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "vendor_category_links_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "vendor_availability" (
    "id" UUID NOT NULL,
    "vendor_id" UUID NOT NULL,
    "date_from" DATE NOT NULL,
    "date_to" DATE NOT NULL,
    "status" "vendor_availability_status" NOT NULL,
    "source" VARCHAR(255),
    "note" TEXT,
    "verified_at" TIMESTAMPTZ(6) NOT NULL,
    "verified_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "vendor_availability_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vendor_availability_days_in_order" CHECK ("date_to" >= "date_from")
);

CREATE UNIQUE INDEX "vendor_categories_category_key_key" ON "vendor_categories"("category_key");
CREATE INDEX "vendor_categories_deleted_at_idx" ON "vendor_categories"("deleted_at");
CREATE INDEX "vendors_name_id_idx" ON "vendors"("name", "id");
CREATE INDEX "vendors_primary_category_id_idx" ON "vendors"("primary_category_id");
CREATE INDEX "vendors_status_idx" ON "vendors"("status");
CREATE INDEX "vendors_bank_details_document_id_idx" ON "vendors"("bank_details_document_id");
CREATE INDEX "vendors_deleted_at_idx" ON "vendors"("deleted_at");
-- One vendor of a name in a city, however it is written; one with no city is told from those that have one.
CREATE UNIQUE INDEX "vendors_standing_name_city_key" ON "vendors"(lower("name"), lower(coalesce("base_city", '')))
    WHERE "deleted_at" IS NULL;
CREATE UNIQUE INDEX "vendor_category_links_vendor_id_category_id_key" ON "vendor_category_links"("vendor_id", "category_id");
CREATE INDEX "vendor_category_links_category_id_idx" ON "vendor_category_links"("category_id");
CREATE INDEX "vendor_availability_vendor_id_date_from_date_to_idx" ON "vendor_availability"("vendor_id", "date_from", "date_to");
CREATE INDEX "vendor_availability_verified_by_idx" ON "vendor_availability"("verified_by");
CREATE INDEX "vendor_availability_deleted_at_idx" ON "vendor_availability"("deleted_at");

ALTER TABLE "vendors" ADD CONSTRAINT "vendors_primary_category_id_fkey" FOREIGN KEY ("primary_category_id") REFERENCES "vendor_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_bank_details_document_id_fkey" FOREIGN KEY ("bank_details_document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_category_links" ADD CONSTRAINT "vendor_category_links_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_category_links" ADD CONSTRAINT "vendor_category_links_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "vendor_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_availability" ADD CONSTRAINT "vendor_availability_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_availability" ADD CONSTRAINT "vendor_availability_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The ten AMPM starts with (data-model §10). It renames, adds and retires them itself.
INSERT INTO "vendor_categories" ("id", "category_key", "name", "sort_order", "updated_at") VALUES
    (gen_random_uuid(), 'decor', 'Décor', 1, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'photography', 'Photography', 2, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'videography', 'Videography', 3, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'sound_light', 'Sound and light', 4, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'artists', 'Artists', 5, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'catering', 'Catering', 6, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'tents_props', 'Tents and props', 7, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'sfx', 'Special effects', 8, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'transport', 'Transport', 9, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'other', 'Other', 10, CURRENT_TIMESTAMP)
ON CONFLICT ("category_key") DO NOTHING;
