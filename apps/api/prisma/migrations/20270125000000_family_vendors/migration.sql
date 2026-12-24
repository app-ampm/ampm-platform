-- A family's own pages of vendors (phase 2 slice 4e, module H, data-model §10, D-333): a conversation about each vendor
-- it was sent, the day it was last reminded of one, and the invented vendors of the demo's sample wedding. Expand
-- only: one enum value, and two columns that are empty or false until used.

SET lock_timeout = '5s';

ALTER TYPE "CommentEntityType" ADD VALUE IF NOT EXISTS 'vendor_assignment';

ALTER TABLE "vendor_assignments" ADD COLUMN "reminded_at" TIMESTAMPTZ(6);
-- Only what the family was shown can be brought up again.
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_reminded_once_shown" CHECK (
    "reminded_at" IS NULL OR "presented_at" IS NOT NULL
);

ALTER TABLE "vendors" ADD COLUMN "is_demo" BOOLEAN NOT NULL DEFAULT false;
-- A real vendor may have the name of an invented one: the sample wedding is written again every night.
DROP INDEX "vendors_standing_name_city_key";
CREATE UNIQUE INDEX "vendors_standing_name_city_key" ON "vendors"(lower("name"), lower(coalesce("base_city", '')))
    WHERE "deleted_at" IS NULL AND NOT "is_demo";
