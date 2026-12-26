-- Photos of an incident, taken on a phone and sent when there is a signal (phase 4 slice 4e, TW-75, D-416). Expand only: one
-- new table, and a new kind of owner for a picture.

SET lock_timeout = '5s';

-- AlterEnum
ALTER TYPE "MediaOwnerType" ADD VALUE 'incident';

-- CreateTable
CREATE TABLE "incident_photos" (
    "id" UUID NOT NULL,
    "incident_id" UUID NOT NULL,
    "taken_at" TIMESTAMPTZ(6) NOT NULL,
    "taken_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "incident_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "incident_photos_incident_id_taken_at_idx" ON "incident_photos"("incident_id", "taken_at");

-- CreateIndex
CREATE INDEX "incident_photos_taken_by_idx" ON "incident_photos"("taken_by");

-- AddForeignKey
ALTER TABLE "incident_photos" ADD CONSTRAINT "incident_photos_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident_photos" ADD CONSTRAINT "incident_photos_taken_by_fkey" FOREIGN KEY ("taken_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

