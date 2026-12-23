-- What AMPM designs for a wedding, version by version (phase 2 slice 5a, module I, data-model §11, D-336). Expand
-- only: two new tables. Their pictures, notes and approvals are rows of tables that know them already.

SET lock_timeout = '5s';

CREATE TYPE "design_category" AS ENUM ('concept', 'moodboard', 'render', 'invitation', 'save_the_date', 'stationery', 'signage', 'other');
CREATE TYPE "design_status" AS ENUM ('briefing', 'in_progress', 'review', 'approved', 'archived');
CREATE TYPE "design_version_status" AS ENUM ('draft', 'shared', 'revision_requested', 'approved', 'rejected', 'superseded', 'withdrawn');

CREATE TABLE "design_items" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID,
    "category" "design_category" NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "brief_text" TEXT,
    "status" "design_status" NOT NULL DEFAULT 'briefing',
    "owner_user_id" UUID NOT NULL,
    "client_visible" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "design_items_pkey" PRIMARY KEY ("id"),
    -- One that was put away, or has no version yet, is not the family's to see; one they are deciding on is.
    CONSTRAINT "design_items_seen_when_shown" CHECK (
        CASE "status"
            WHEN 'briefing' THEN NOT "client_visible"
            WHEN 'archived' THEN NOT "client_visible"
            WHEN 'review' THEN "client_visible"
            WHEN 'approved' THEN "client_visible"
            ELSE true
        END
    )
);

CREATE INDEX "design_items_project_id_status_idx" ON "design_items"("project_id", "status");
CREATE INDEX "design_items_function_id_project_id_idx" ON "design_items"("function_id", "project_id");
CREATE INDEX "design_items_owner_user_id_idx" ON "design_items"("owner_user_id");
CREATE INDEX "design_items_deleted_at_idx" ON "design_items"("deleted_at");

ALTER TABLE "design_items" ADD CONSTRAINT "design_items_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "design_items" ADD CONSTRAINT "design_items_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "design_items" ADD CONSTRAINT "design_items_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "design_versions" (
    "id" UUID NOT NULL,
    "design_item_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "summary" TEXT,
    "status" "design_version_status" NOT NULL DEFAULT 'draft',
    "shared_at" TIMESTAMPTZ(6),
    "shared_by" UUID,
    "approval_id" UUID,
    "decided_at" TIMESTAMPTZ(6),
    "decided_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "design_versions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "design_versions_number_from_one" CHECK ("version_number" >= 1),
    -- A draft is the team's alone, and the only version that can be deleted; every other one was shared, by somebody,
    -- and asked about.
    CONSTRAINT "design_versions_shared_as_a_whole" CHECK (
        CASE WHEN "status" = 'draft'
            THEN num_nonnulls("shared_at", "shared_by", "approval_id") = 0
            ELSE num_nulls("shared_at", "shared_by", "approval_id") = 0 AND "deleted_at" IS NULL
        END
    ),
    -- The family's answer has its day and its person, and one that still waits has neither.
    CONSTRAINT "design_versions_answer_is_whole" CHECK (
        num_nonnulls("decided_at", "decided_by") IN (0, 2)
        AND CASE
            WHEN "status" IN ('approved', 'rejected', 'revision_requested') THEN "decided_at" IS NOT NULL
            WHEN "status" = 'superseded' THEN true
            ELSE "decided_at" IS NULL
        END
    )
);

CREATE UNIQUE INDEX "design_versions_approval_id_key" ON "design_versions"("approval_id");
-- A deleted draft gives its number back: the family never saw it.
CREATE UNIQUE INDEX "design_versions_number_key" ON "design_versions"("design_item_id", "version_number")
    WHERE "deleted_at" IS NULL;
-- One being worked on, one the family is deciding on and one they agreed to.
CREATE UNIQUE INDEX "design_versions_one_of_each_key" ON "design_versions"("design_item_id", "status")
    WHERE "deleted_at" IS NULL AND "status" IN ('draft', 'shared', 'approved');
CREATE INDEX "design_versions_design_item_id_idx" ON "design_versions"("design_item_id");
CREATE INDEX "design_versions_shared_by_idx" ON "design_versions"("shared_by");
CREATE INDEX "design_versions_decided_by_idx" ON "design_versions"("decided_by");
CREATE INDEX "design_versions_deleted_at_idx" ON "design_versions"("deleted_at");

ALTER TABLE "design_versions" ADD CONSTRAINT "design_versions_design_item_id_fkey" FOREIGN KEY ("design_item_id") REFERENCES "design_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "design_versions" ADD CONSTRAINT "design_versions_approval_id_fkey" FOREIGN KEY ("approval_id") REFERENCES "approvals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "design_versions" ADD CONSTRAINT "design_versions_shared_by_fkey" FOREIGN KEY ("shared_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "design_versions" ADD CONSTRAINT "design_versions_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
