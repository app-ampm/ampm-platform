-- A wedding's budget, line by line (phase 2 slice 3a, data-model §9, D-322). Expand only: three new tables that
-- nothing before this migration reads. The categories are planted here rather than by the seed, so every
-- environment has them once it has the table; Finance and the Super Admin keep them from then on.
-- Amounts are in the wedding's one currency (`wedding_projects.currency`), so no line carries its own.

SET lock_timeout = '5s';

CREATE TYPE "budget_side" AS ENUM ('hotel', 'vendor');
CREATE TYPE "budget_line_status" AS ENUM ('draft', 'proposed', 'approved', 'committed', 'invoiced', 'paid', 'closed');

CREATE TABLE "budget_categories" (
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

    CONSTRAINT "budget_categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "budget_lines" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID,
    "category_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "estimate_amount" DECIMAL(14,2),
    "approved_amount" DECIMAL(14,2),
    "internal_cost_estimate" DECIMAL(14,2),
    "status" "budget_line_status" NOT NULL DEFAULT 'draft',
    "side" "budget_side",
    "client_visible" BOOLEAN NOT NULL DEFAULT false,
    "approval_id" UUID,
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "budget_lines_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "budget_lines_amounts_not_negative" CHECK (
        "estimate_amount" >= 0 AND "approved_amount" >= 0 AND "internal_cost_estimate" >= 0
    ),
    CONSTRAINT "budget_lines_asked_about_an_amount" CHECK (
        "status" <> 'proposed' OR ("estimate_amount" IS NOT NULL AND "client_visible")
    ),
    -- Every status after `proposed` rests on an amount the family approved.
    CONSTRAINT "budget_lines_approved_with_its_amount" CHECK (
        "status" IN ('draft', 'proposed') OR "approved_amount" IS NOT NULL
    ),
    CONSTRAINT "budget_lines_approved_by_an_approval" CHECK (
        ("approved_amount" IS NOT NULL) = ("approval_id" IS NOT NULL)
    ),
    CONSTRAINT "budget_lines_approved_stays_shared" CHECK ("approved_amount" IS NULL OR "client_visible")
);

CREATE TABLE "budget_line_versions" (
    "id" UUID NOT NULL,
    "budget_line_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "amount" DECIMAL(14,2) NOT NULL,
    "approval_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "budget_line_versions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "budget_line_versions_amount_not_negative" CHECK ("amount" >= 0),
    CONSTRAINT "budget_line_versions_counted_from_one" CHECK ("version_number" >= 1)
);

CREATE UNIQUE INDEX "budget_categories_category_key_key" ON "budget_categories"("category_key");
CREATE INDEX "budget_categories_deleted_at_idx" ON "budget_categories"("deleted_at");
CREATE UNIQUE INDEX "budget_lines_approval_id_key" ON "budget_lines"("approval_id");
CREATE INDEX "budget_lines_project_id_category_id_idx" ON "budget_lines"("project_id", "category_id");
CREATE INDEX "budget_lines_function_id_project_id_idx" ON "budget_lines"("function_id", "project_id");
CREATE INDEX "budget_lines_category_id_idx" ON "budget_lines"("category_id");
CREATE INDEX "budget_lines_deleted_at_idx" ON "budget_lines"("deleted_at");
CREATE UNIQUE INDEX "budget_line_versions_approval_id_key" ON "budget_line_versions"("approval_id");
CREATE UNIQUE INDEX "budget_line_versions_budget_line_id_version_number_key" ON "budget_line_versions"("budget_line_id", "version_number");
CREATE INDEX "budget_line_versions_deleted_at_idx" ON "budget_line_versions"("deleted_at");

ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "budget_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_approval_id_fkey" FOREIGN KEY ("approval_id") REFERENCES "approvals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "budget_line_versions" ADD CONSTRAINT "budget_line_versions_budget_line_id_fkey" FOREIGN KEY ("budget_line_id") REFERENCES "budget_lines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "budget_line_versions" ADD CONSTRAINT "budget_line_versions_approval_id_fkey" FOREIGN KEY ("approval_id") REFERENCES "approvals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A starter set, the names the budget boards use. AMPM's own list is still to come.
INSERT INTO "budget_categories" ("id", "category_key", "name", "sort_order", "updated_at") VALUES
    (gen_random_uuid(), 'venue_and_rooms', 'Venue and rooms', 1, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'food_and_drink', 'Food and drink', 2, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'decor', 'Décor', 3, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'music_and_artists', 'Music and artists', 4, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'invitations', 'Invitations', 5, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'transport', 'Transport', 6, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'makeup', 'Makeup', 7, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'photography', 'Photography', 8, CURRENT_TIMESTAMP),
    (gen_random_uuid(), 'other', 'Other', 9, CURRENT_TIMESTAMP)
ON CONFLICT ("category_key") DO NOTHING;
