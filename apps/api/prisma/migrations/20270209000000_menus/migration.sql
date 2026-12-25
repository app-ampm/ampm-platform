-- What is served at a wedding's functions, version by version, up to the family's yes (phase 3 slice 4a, module L,
-- data-model §14, D-378). Expand only: three new tables. How many come and what they eat is counted from the guests'
-- answers and stored nowhere here; the numbers given to the hotel come with slice 4d.

SET lock_timeout = '5s';

CREATE TYPE "menu_service_style" AS ENUM ('buffet', 'plated', 'live_counters', 'mixed');
CREATE TYPE "menu_status" AS ENUM ('draft', 'review', 'approved', 'closed');
CREATE TYPE "menu_version_status" AS ENUM ('draft', 'shared', 'revision_requested', 'approved', 'rejected', 'superseded', 'withdrawn');
CREATE TYPE "dish_food" AS ENUM ('veg', 'non_veg');
CREATE TYPE "dish_mark" AS ENUM ('jain', 'vegan', 'gluten_free', 'contains_nuts');

CREATE TABLE "menus" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "service_style" "menu_service_style" NOT NULL,
    -- Who cooks: a vendor of the wedding, or the hotel when it is empty.
    "caterer_assignment_id" UUID,
    -- INTERNAL: what one plate costs the family, and the line of their budget it is paid from.
    "plate_price" DECIMAL(14,2),
    "budget_line_id" UUID,
    "status" "menu_status" NOT NULL DEFAULT 'draft',
    "client_visible" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "menus_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "menus_no_price_below_zero" CHECK ("plate_price" >= 0),
    -- One that was put away is not the family's to see; one they are deciding on, or agreed to, is.
    CONSTRAINT "menus_seen_when_shown" CHECK (
        CASE "status"
            WHEN 'closed' THEN NOT "client_visible"
            WHEN 'review' THEN "client_visible"
            WHEN 'approved' THEN "client_visible"
            ELSE true
        END
    )
);

CREATE INDEX "menus_project_id_status_idx" ON "menus"("project_id", "status");
CREATE INDEX "menus_function_id_project_id_idx" ON "menus"("function_id", "project_id");
CREATE INDEX "menus_caterer_assignment_id_project_id_idx" ON "menus"("caterer_assignment_id", "project_id");
CREATE INDEX "menus_budget_line_id_project_id_idx" ON "menus"("budget_line_id", "project_id");
CREATE INDEX "menus_deleted_at_idx" ON "menus"("deleted_at");

ALTER TABLE "menus" ADD CONSTRAINT "menus_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menus" ADD CONSTRAINT "menus_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menus" ADD CONSTRAINT "menus_caterer_assignment_id_project_id_fkey" FOREIGN KEY ("caterer_assignment_id", "project_id") REFERENCES "vendor_assignments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menus" ADD CONSTRAINT "menus_budget_line_id_project_id_fkey" FOREIGN KEY ("budget_line_id", "project_id") REFERENCES "budget_lines"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "menu_versions" (
    "id" UUID NOT NULL,
    "menu_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "summary" TEXT,
    "status" "menu_version_status" NOT NULL DEFAULT 'draft',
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

    CONSTRAINT "menu_versions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "menu_versions_number_from_one" CHECK ("version_number" >= 1),
    -- A draft is the team's alone, and the only version that can be deleted; every other one was shared, by somebody,
    -- and asked about.
    CONSTRAINT "menu_versions_shared_as_a_whole" CHECK (
        CASE WHEN "status" = 'draft'
            THEN num_nonnulls("shared_at", "shared_by", "approval_id") = 0
            ELSE num_nulls("shared_at", "shared_by", "approval_id") = 0 AND "deleted_at" IS NULL
        END
    ),
    -- The family's answer has its day and its person, and one that still waits has neither.
    CONSTRAINT "menu_versions_answer_is_whole" CHECK (
        num_nonnulls("decided_at", "decided_by") IN (0, 2)
        AND CASE
            WHEN "status" IN ('approved', 'rejected', 'revision_requested') THEN "decided_at" IS NOT NULL
            WHEN "status" = 'superseded' THEN true
            ELSE "decided_at" IS NULL
        END
    )
);

CREATE UNIQUE INDEX "menu_versions_approval_id_key" ON "menu_versions"("approval_id");
-- A deleted draft gives its number back: the family never saw it.
CREATE UNIQUE INDEX "menu_versions_number_key" ON "menu_versions"("menu_id", "version_number")
    WHERE "deleted_at" IS NULL;
-- One being worked on, one the family is deciding on and one they agreed to.
CREATE UNIQUE INDEX "menu_versions_one_of_each_key" ON "menu_versions"("menu_id", "status")
    WHERE "deleted_at" IS NULL AND "status" IN ('draft', 'shared', 'approved');
CREATE INDEX "menu_versions_menu_id_idx" ON "menu_versions"("menu_id");
CREATE INDEX "menu_versions_shared_by_idx" ON "menu_versions"("shared_by");
CREATE INDEX "menu_versions_decided_by_idx" ON "menu_versions"("decided_by");
CREATE INDEX "menu_versions_deleted_at_idx" ON "menu_versions"("deleted_at");

ALTER TABLE "menu_versions" ADD CONSTRAINT "menu_versions_menu_id_fkey" FOREIGN KEY ("menu_id") REFERENCES "menus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menu_versions" ADD CONSTRAINT "menu_versions_approval_id_fkey" FOREIGN KEY ("approval_id") REFERENCES "approvals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menu_versions" ADD CONSTRAINT "menu_versions_shared_by_fkey" FOREIGN KEY ("shared_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "menu_versions" ADD CONSTRAINT "menu_versions_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- One dish of one version. A draft's dishes are written anew each time it changes, and go with a draft that is deleted.
CREATE TABLE "menu_items" (
    "id" UUID NOT NULL,
    "menu_version_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "course" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(200),
    "food" "dish_food" NOT NULL,
    "marks" "dish_mark"[] NOT NULL DEFAULT '{}',
    "is_live_counter" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "menu_items_place_from_zero" CHECK ("sort_order" >= 0),
    -- Jain and vegan food has no meat, fish or egg in it.
    CONSTRAINT "menu_items_marks_agree" CHECK ("food" = 'veg' OR NOT "marks" && ARRAY['jain', 'vegan']::"dish_mark"[])
);

CREATE UNIQUE INDEX "menu_items_menu_version_id_sort_order_key" ON "menu_items"("menu_version_id", "sort_order");

ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_menu_version_id_fkey" FOREIGN KEY ("menu_version_id") REFERENCES "menu_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
