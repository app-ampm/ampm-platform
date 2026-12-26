-- What has to be right before a function goes live (phase 4 slice 1a, module F, data-model §17, D-401). Expand only: three
-- new tables, empty but for AMPM's first list of checks until the wedding day is switched on (`feature.flags.wedding_day`).

SET lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "checklist_entity" AS ENUM ('function', 'project');

-- CreateEnum
CREATE TYPE "checklist_item_status" AS ENUM ('pending', 'blocked', 'done', 'not_applicable');

-- CreateTable
CREATE TABLE "checklist_templates" (
    "id" UUID NOT NULL,
    "template_key" VARCHAR(64) NOT NULL,
    "entity_type" "checklist_entity" NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "items_json" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "checklist_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklists" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "template_id" UUID,
    "entity_type" "checklist_entity" NOT NULL,
    "function_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "checklists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklist_items" (
    "id" UUID NOT NULL,
    "checklist_id" UUID NOT NULL,
    "item_key" VARCHAR(64),
    "title" VARCHAR(255) NOT NULL,
    "position" INTEGER NOT NULL,
    "is_required" BOOLEAN NOT NULL DEFAULT true,
    "owner_user_id" UUID,
    "owner_name" VARCHAR(255),
    "due_at" TIMESTAMPTZ(6),
    "minutes_before" INTEGER,
    "status" "checklist_item_status" NOT NULL DEFAULT 'pending',
    "blocked_reason" TEXT,
    "completed_by" UUID,
    "completed_at" TIMESTAMPTZ(6),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "checklist_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "checklist_templates_template_key_key" ON "checklist_templates"("template_key");

-- CreateIndex
CREATE INDEX "checklist_templates_deleted_at_idx" ON "checklist_templates"("deleted_at");

-- CreateIndex
CREATE INDEX "checklists_project_id_idx" ON "checklists"("project_id");

-- CreateIndex
CREATE INDEX "checklists_template_id_idx" ON "checklists"("template_id");

-- CreateIndex
CREATE INDEX "checklists_deleted_at_idx" ON "checklists"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "checklists_function_id_project_id_key" ON "checklists"("function_id", "project_id");

-- CreateIndex
CREATE INDEX "checklist_items_checklist_id_position_idx" ON "checklist_items"("checklist_id", "position");

-- CreateIndex
CREATE INDEX "checklist_items_owner_user_id_idx" ON "checklist_items"("owner_user_id");

-- CreateIndex
CREATE INDEX "checklist_items_completed_by_idx" ON "checklist_items"("completed_by");

-- CreateIndex
CREATE INDEX "checklist_items_deleted_at_idx" ON "checklist_items"("deleted_at");

-- AddForeignKey
ALTER TABLE "checklists" ADD CONSTRAINT "checklists_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklists" ADD CONSTRAINT "checklists_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "checklist_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklists" ADD CONSTRAINT "checklists_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_checklist_id_fkey" FOREIGN KEY ("checklist_id") REFERENCES "checklists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_completed_by_fkey" FOREIGN KEY ("completed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- A function's list names its function, and a wedding is closed by one list.
ALTER TABLE "checklists" ADD CONSTRAINT "checklists_function_with_its_kind" CHECK (("entity_type" = 'function') = ("function_id" IS NOT NULL));
CREATE UNIQUE INDEX "checklists_one_per_closing" ON "checklists"("project_id") WHERE "entity_type" = 'project' AND "deleted_at" IS NULL;

ALTER TABLE "checklist_items"
    ADD CONSTRAINT "checklist_items_one_owner" CHECK ("owner_user_id" IS NULL OR "owner_name" IS NULL),
    ADD CONSTRAINT "checklist_items_one_time" CHECK (("due_at" IS NULL OR "minutes_before" IS NULL) AND COALESCE("minutes_before", 0) >= 0),
    ADD CONSTRAINT "checklist_items_stuck_on_something" CHECK (("status" = 'blocked') = ("blocked_reason" IS NOT NULL)),
    ADD CONSTRAINT "checklist_items_done_by_somebody" CHECK (("status" = 'done') = ("completed_at" IS NOT NULL) AND ("completed_at" IS NULL) = ("completed_by" IS NULL)),
    ADD CONSTRAINT "checklist_items_required_not_left_out" CHECK ("status" <> 'not_applicable' OR NOT "is_required"),
    ADD CONSTRAINT "checklist_items_version" CHECK ("version" >= 1);

-- The ten checks of the design's readiness board; AMPM edits them under Settings.
INSERT INTO "checklist_templates" ("id", "template_key", "entity_type", "name", "items_json", "updated_at") VALUES
    (gen_random_uuid(), 'function_readiness', 'function', 'Before a function goes live', '[
        {"title": "Fire permit", "isRequired": true, "ownerName": null, "minutesBefore": 4320},
        {"title": "Headcount sent", "isRequired": true, "ownerName": null, "minutesBefore": 2880},
        {"title": "Weather plan", "isRequired": true, "ownerName": null, "minutesBefore": 1440},
        {"title": "Transfers named", "isRequired": true, "ownerName": null, "minutesBefore": 1440},
        {"title": "Performance order", "isRequired": true, "ownerName": null, "minutesBefore": 1440},
        {"title": "Backup generator tested", "isRequired": true, "ownerName": null, "minutesBefore": 240},
        {"title": "First-aid point", "isRequired": true, "ownerName": "Hotel", "minutesBefore": 240},
        {"title": "Sound check", "isRequired": true, "ownerName": "DJ", "minutesBefore": 180},
        {"title": "Décor installed", "isRequired": true, "ownerName": null, "minutesBefore": 120},
        {"title": "Security sign-off", "isRequired": true, "ownerName": "Hotel", "minutesBefore": 60}
    ]', CURRENT_TIMESTAMP);
