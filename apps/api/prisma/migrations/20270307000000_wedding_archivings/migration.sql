-- What becomes of a closed wedding once its family has read it to the end (phase 4, slice 6e, TW-45, Q23, D-429). Expand
-- only: one new table, one nullable column on the wedding's places, and the key of a column that is empty everywhere.

SET lock_timeout = '5s';

-- AlterTable
ALTER TABLE "project_members" ADD COLUMN     "archived_at" TIMESTAMPTZ(6);

-- CreateTable
CREATE TABLE "wedding_archivings" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "asked_by" UUID,
    "asked_at" TIMESTAMPTZ(6),
    "refused_by" UUID,
    "refused_at" TIMESTAMPTZ(6),
    "refused_reason" VARCHAR(255),
    "again_by" UUID,
    "again_at" TIMESTAMPTZ(6),
    "again_reason" VARCHAR(255),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "wedding_archivings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "wedding_archivings_project_id_key" ON "wedding_archivings"("project_id");

-- AddForeignKey
ALTER TABLE "wedding_projects" ADD CONSTRAINT "wedding_projects_archived_by_fkey" FOREIGN KEY ("archived_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wedding_archivings" ADD CONSTRAINT "wedding_archivings_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wedding_archivings" ADD CONSTRAINT "wedding_archivings_asked_by_fkey" FOREIGN KEY ("asked_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wedding_archivings" ADD CONSTRAINT "wedding_archivings_refused_by_fkey" FOREIGN KEY ("refused_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wedding_archivings" ADD CONSTRAINT "wedding_archivings_again_by_fkey" FOREIGN KEY ("again_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Each of the three says who and when together; the last two say why.
ALTER TABLE "wedding_archivings"
  ADD CONSTRAINT "wedding_archivings_asked" CHECK (("asked_by" IS NULL) = ("asked_at" IS NULL)),
  ADD CONSTRAINT "wedding_archivings_refused" CHECK (
    num_nonnulls("refused_by", "refused_at", "refused_reason") IN (0, 3)
    AND ("refused_at" IS NULL OR "asked_at" IS NOT NULL)
  ),
  ADD CONSTRAINT "wedding_archivings_again" CHECK (num_nonnulls("again_by", "again_at", "again_reason") IN (0, 3));

-- Only a place that was taken off can have gone with the wedding. Every row of today has none, so nothing is looked at twice.
ALTER TABLE "project_members"
  ADD CONSTRAINT "project_members_archived" CHECK ("archived_at" IS NULL OR "status" = 'removed') NOT VALID;
ALTER TABLE "project_members" VALIDATE CONSTRAINT "project_members_archived";
