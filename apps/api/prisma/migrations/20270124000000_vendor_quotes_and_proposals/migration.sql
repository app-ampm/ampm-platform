-- What vendors ask AMPM for their work, and what AMPM offers a family for it, version by version (phase 2 slice 4d,
-- module H, data-model §10, D-332). Expand only: two new tables, and two columns that are empty or false until used.

SET lock_timeout = '5s';

-- The one AMPM would choose, of those offered for the same work.
ALTER TABLE "vendor_assignments" ADD COLUMN "is_pick" BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX "vendor_assignments_id_project_id_key" ON "vendor_assignments"("id", "project_id");
CREATE UNIQUE INDEX "vendor_assignments_one_pick_key" ON "vendor_assignments"(
    "project_id", "category_id", coalesce("function_id", '00000000-0000-0000-0000-000000000000'::uuid)
) WHERE "is_pick" AND "deleted_at" IS NULL AND "status" NOT IN ('declined', 'cancelled');

CREATE TABLE "vendor_quotes" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "vendor_assignment_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "received_on" DATE NOT NULL,
    "valid_until" DATE,
    "document_id" UUID,
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "vendor_quotes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vendor_quotes_amount_not_negative" CHECK ("amount" >= 0)
);

CREATE UNIQUE INDEX "vendor_quotes_vendor_assignment_id_version_number_key" ON "vendor_quotes"("vendor_assignment_id", "version_number");
CREATE UNIQUE INDEX "vendor_quotes_id_vendor_assignment_id_key" ON "vendor_quotes"("id", "vendor_assignment_id");
CREATE INDEX "vendor_quotes_vendor_assignment_id_project_id_idx" ON "vendor_quotes"("vendor_assignment_id", "project_id");
CREATE INDEX "vendor_quotes_created_by_idx" ON "vendor_quotes"("created_by");
CREATE INDEX "vendor_quotes_document_id_idx" ON "vendor_quotes"("document_id");
CREATE INDEX "vendor_quotes_deleted_at_idx" ON "vendor_quotes"("deleted_at");

ALTER TABLE "vendor_quotes" ADD CONSTRAINT "vendor_quotes_vendor_assignment_id_project_id_fkey" FOREIGN KEY ("vendor_assignment_id", "project_id") REFERENCES "vendor_assignments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_quotes" ADD CONSTRAINT "vendor_quotes_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_quotes" ADD CONSTRAINT "vendor_quotes_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TYPE "vendor_proposal_status" AS ENUM ('draft', 'shared', 'revision_requested', 'accepted', 'declined', 'superseded', 'withdrawn');

CREATE TABLE "vendor_proposals" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "vendor_assignment_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "inclusions" TEXT[],
    "client_amount" DECIMAL(14,2) NOT NULL,
    "internal_cost" DECIMAL(14,2),
    "quote_id" UUID,
    "valid_until" DATE,
    "status" "vendor_proposal_status" NOT NULL DEFAULT 'draft',
    "document_id" UUID,
    "budget_line_id" UUID,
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

    CONSTRAINT "vendor_proposals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vendor_proposals_amounts_not_negative" CHECK ("client_amount" >= 0 AND "internal_cost" >= 0),
    -- A draft is the team's alone; every other version was shared, by somebody, for a line of the budget, and asked about.
    CONSTRAINT "vendor_proposals_shared_as_a_whole" CHECK (
        CASE WHEN "status" = 'draft'
            THEN num_nonnulls("shared_at", "shared_by", "approval_id", "budget_line_id") = 0
            ELSE num_nulls("shared_at", "shared_by", "approval_id", "budget_line_id") = 0
        END
    ),
    -- The family's answer has its day and its person, and one that still waits has neither.
    CONSTRAINT "vendor_proposals_answer_is_whole" CHECK (
        num_nonnulls("decided_at", "decided_by") IN (0, 2)
        AND CASE
            WHEN "status" IN ('accepted', 'declined', 'revision_requested') THEN "decided_at" IS NOT NULL
            WHEN "status" = 'superseded' THEN true
            ELSE "decided_at" IS NULL
        END
    )
);

CREATE UNIQUE INDEX "vendor_proposals_approval_id_key" ON "vendor_proposals"("approval_id");
CREATE UNIQUE INDEX "vendor_proposals_vendor_assignment_id_version_number_key" ON "vendor_proposals"("vendor_assignment_id", "version_number");
-- One being written, one the family is deciding on and one they agreed to, for the same vendor's work.
CREATE UNIQUE INDEX "vendor_proposals_one_of_each_key" ON "vendor_proposals"("vendor_assignment_id", "status")
    WHERE "deleted_at" IS NULL AND "status" IN ('draft', 'shared', 'accepted');
CREATE INDEX "vendor_proposals_project_id_status_idx" ON "vendor_proposals"("project_id", "status");
CREATE INDEX "vendor_proposals_vendor_assignment_id_project_id_idx" ON "vendor_proposals"("vendor_assignment_id", "project_id");
CREATE INDEX "vendor_proposals_budget_line_id_project_id_idx" ON "vendor_proposals"("budget_line_id", "project_id");
CREATE INDEX "vendor_proposals_quote_id_vendor_assignment_id_idx" ON "vendor_proposals"("quote_id", "vendor_assignment_id");
CREATE INDEX "vendor_proposals_document_id_idx" ON "vendor_proposals"("document_id");
CREATE INDEX "vendor_proposals_shared_by_idx" ON "vendor_proposals"("shared_by");
CREATE INDEX "vendor_proposals_decided_by_idx" ON "vendor_proposals"("decided_by");
CREATE INDEX "vendor_proposals_deleted_at_idx" ON "vendor_proposals"("deleted_at");

ALTER TABLE "vendor_proposals" ADD CONSTRAINT "vendor_proposals_vendor_assignment_id_project_id_fkey" FOREIGN KEY ("vendor_assignment_id", "project_id") REFERENCES "vendor_assignments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_proposals" ADD CONSTRAINT "vendor_proposals_quote_id_vendor_assignment_id_fkey" FOREIGN KEY ("quote_id", "vendor_assignment_id") REFERENCES "vendor_quotes"("id", "vendor_assignment_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_proposals" ADD CONSTRAINT "vendor_proposals_budget_line_id_project_id_fkey" FOREIGN KEY ("budget_line_id", "project_id") REFERENCES "budget_lines"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_proposals" ADD CONSTRAINT "vendor_proposals_approval_id_fkey" FOREIGN KEY ("approval_id") REFERENCES "approvals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_proposals" ADD CONSTRAINT "vendor_proposals_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_proposals" ADD CONSTRAINT "vendor_proposals_shared_by_fkey" FOREIGN KEY ("shared_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_proposals" ADD CONSTRAINT "vendor_proposals_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Whose price a line of the budget is at.
ALTER TABLE "budget_lines" ADD COLUMN "vendor_assignment_id" UUID;
CREATE INDEX "budget_lines_vendor_assignment_id_project_id_idx" ON "budget_lines"("vendor_assignment_id", "project_id");
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_vendor_assignment_id_project_id_fkey" FOREIGN KEY ("vendor_assignment_id", "project_id") REFERENCES "vendor_assignments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
