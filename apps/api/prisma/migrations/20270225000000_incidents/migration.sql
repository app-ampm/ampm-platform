-- What goes wrong at a wedding, who has it and what fixed it (phase 4 slice 3a, TW-75, D-411). Expand only: two new
-- tables.

SET lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "incident_severity" AS ENUM ('low', 'medium', 'high', 'critical');

-- CreateEnum
CREATE TYPE "incident_status" AS ENUM ('open', 'assigned', 'in_progress', 'escalated', 'resolved', 'closed');

-- CreateEnum
CREATE TYPE "incident_update_kind" AS ENUM ('reported', 'given', 'started', 'went_up', 'note', 'fixed', 'closed', 'reopened');

-- CreateTable
CREATE TABLE "incidents" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID,
    "category" VARCHAR(40) NOT NULL,
    "severity" "incident_severity" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "status" "incident_status" NOT NULL DEFAULT 'open',
    "reported_by" UUID NOT NULL,
    "reported_at" TIMESTAMPTZ(6) NOT NULL,
    "open_since" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_user_id" UUID,
    "assigned_name" VARCHAR(120),
    "assigned_phone" VARCHAR(32),
    "next_check_at" TIMESTAMPTZ(6),
    "escalated_at" TIMESTAMPTZ(6),
    "resolved_at" TIMESTAMPTZ(6),
    "resolved_by" UUID,
    "resolution_notes" TEXT,
    "closed_at" TIMESTAMPTZ(6),
    "client_visible" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incident_updates" (
    "id" UUID NOT NULL,
    "incident_id" UUID NOT NULL,
    "kind" "incident_update_kind" NOT NULL,
    "happened_at" TIMESTAMPTZ(6) NOT NULL,
    "author_user_id" UUID,
    "to_name" VARCHAR(255),
    "body" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incident_updates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "incidents_project_id_status_idx" ON "incidents"("project_id", "status");

-- CreateIndex
CREATE INDEX "incidents_function_id_project_id_idx" ON "incidents"("function_id", "project_id");

-- CreateIndex
CREATE INDEX "incidents_status_open_since_idx" ON "incidents"("status", "open_since");

-- CreateIndex
CREATE INDEX "incidents_reported_by_idx" ON "incidents"("reported_by");

-- CreateIndex
CREATE INDEX "incidents_assigned_user_id_idx" ON "incidents"("assigned_user_id");

-- CreateIndex
CREATE INDEX "incidents_resolved_by_idx" ON "incidents"("resolved_by");

-- CreateIndex
CREATE INDEX "incidents_deleted_at_idx" ON "incidents"("deleted_at");

-- CreateIndex
CREATE INDEX "incident_updates_incident_id_happened_at_idx" ON "incident_updates"("incident_id", "happened_at");

-- CreateIndex
CREATE INDEX "incident_updates_author_user_id_idx" ON "incident_updates"("author_user_id");

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_assigned_user_id_fkey" FOREIGN KEY ("assigned_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidents" ADD CONSTRAINT "incidents_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident_updates" ADD CONSTRAINT "incident_updates_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident_updates" ADD CONSTRAINT "incident_updates_author_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "incidents"
    ADD CONSTRAINT "incidents_one_holder" CHECK (num_nonnulls("assigned_user_id", "assigned_name") <= 1),
    ADD CONSTRAINT "incidents_held" CHECK (
        ("status" <> 'open' OR num_nonnulls("assigned_user_id", "assigned_name") = 0)
        AND ("status" NOT IN ('assigned', 'in_progress') OR num_nonnulls("assigned_user_id", "assigned_name") = 1)
    ),
    ADD CONSTRAINT "incidents_phone_beside_name" CHECK ("assigned_phone" IS NULL OR "assigned_name" IS NOT NULL),
    ADD CONSTRAINT "incidents_critical_fix" CHECK (
        "severity" <> 'critical' OR "status" NOT IN ('resolved', 'closed') OR "resolution_notes" IS NOT NULL
    );
