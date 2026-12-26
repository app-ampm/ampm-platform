-- The run of show of a function, and the versions of it the crew was sent (phase 4 slice 2a, TW-73, D-407). Expand only:
-- two new tables.

SET lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "CueStatus" AS ENUM ('pending', 'in_progress', 'done', 'skipped');

-- CreateTable
CREATE TABLE "run_of_show_items" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "planned_start" TIMESTAMPTZ(6) NOT NULL,
    "planned_end" TIMESTAMPTZ(6),
    "cue" VARCHAR(255) NOT NULL,
    "notes" TEXT,
    "owner_user_id" UUID,
    "owner_name" VARCHAR(120),
    "vendor_assignment_id" UUID,
    "programme_item_id" UUID,
    "status" "CueStatus" NOT NULL DEFAULT 'pending',
    "actual_start" TIMESTAMPTZ(6),
    "actual_end" TIMESTAMPTZ(6),
    "skip_reason" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "run_of_show_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "run_of_show_versions" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "cues" JSONB NOT NULL,
    "sent_by" UUID,
    "sent_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "run_of_show_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "run_of_show_items_project_id_idx" ON "run_of_show_items"("project_id");

-- CreateIndex
CREATE INDEX "run_of_show_items_function_id_project_id_idx" ON "run_of_show_items"("function_id", "project_id");

-- CreateIndex
CREATE INDEX "run_of_show_items_vendor_assignment_id_project_id_idx" ON "run_of_show_items"("vendor_assignment_id", "project_id");

-- CreateIndex
CREATE INDEX "run_of_show_items_owner_user_id_idx" ON "run_of_show_items"("owner_user_id");

-- CreateIndex
CREATE INDEX "run_of_show_items_programme_item_id_idx" ON "run_of_show_items"("programme_item_id");

-- CreateIndex
CREATE INDEX "run_of_show_items_deleted_at_idx" ON "run_of_show_items"("deleted_at");

-- CreateIndex
CREATE INDEX "run_of_show_versions_project_id_idx" ON "run_of_show_versions"("project_id");

-- CreateIndex
CREATE INDEX "run_of_show_versions_function_id_project_id_idx" ON "run_of_show_versions"("function_id", "project_id");

-- CreateIndex
CREATE INDEX "run_of_show_versions_sent_by_idx" ON "run_of_show_versions"("sent_by");

-- CreateIndex
CREATE UNIQUE INDEX "run_of_show_versions_function_id_version_key" ON "run_of_show_versions"("function_id", "version");

-- AddForeignKey
ALTER TABLE "run_of_show_items" ADD CONSTRAINT "run_of_show_items_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_of_show_items" ADD CONSTRAINT "run_of_show_items_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_of_show_items" ADD CONSTRAINT "run_of_show_items_vendor_assignment_id_project_id_fkey" FOREIGN KEY ("vendor_assignment_id", "project_id") REFERENCES "vendor_assignments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_of_show_items" ADD CONSTRAINT "run_of_show_items_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_of_show_items" ADD CONSTRAINT "run_of_show_items_programme_item_id_fkey" FOREIGN KEY ("programme_item_id") REFERENCES "function_programme_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_of_show_versions" ADD CONSTRAINT "run_of_show_versions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_of_show_versions" ADD CONSTRAINT "run_of_show_versions_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_of_show_versions" ADD CONSTRAINT "run_of_show_versions_sent_by_fkey" FOREIGN KEY ("sent_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


ALTER TABLE "run_of_show_items"
    ADD CONSTRAINT "run_of_show_items_times" CHECK ("planned_end" IS NULL OR "planned_end" >= "planned_start"),
    ADD CONSTRAINT "run_of_show_items_one_caller" CHECK ("owner_user_id" IS NULL OR "owner_name" IS NULL),
    ADD CONSTRAINT "run_of_show_items_skipped_says_why" CHECK (("status" = 'skipped') = ("skip_reason" IS NOT NULL));

ALTER TABLE "run_of_show_versions"
    ADD CONSTRAINT "run_of_show_versions_counted" CHECK ("version" > 0);
