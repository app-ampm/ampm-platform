-- The vendors AMPM offers a wedding, and what its family says of each (phase 2 slice 4c, module H, data-model §10,
-- D-330). Expand only: one new table.

SET lock_timeout = '5s';

CREATE TYPE "vendor_assignment_status" AS ENUM ('option', 'shortlisted', 'selected', 'contracted', 'delivering', 'completed', 'cancelled', 'declined');
CREATE TYPE "vendor_client_decision" AS ENUM ('none', 'interested', 'shortlisted', 'selected', 'declined');

CREATE TABLE "vendor_assignments" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "function_id" UUID,
    "vendor_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "scope_text" TEXT,
    "status" "vendor_assignment_status" NOT NULL DEFAULT 'option',
    "client_decision" "vendor_client_decision" NOT NULL DEFAULT 'none',
    "client_decision_at" TIMESTAMPTZ(6),
    "client_decision_by" UUID,
    "client_decision_comment" TEXT,
    "client_decision_recorded_by" UUID,
    "client_decision_evidence_document_id" UUID,
    "presented_at" TIMESTAMPTZ(6),
    "presented_by" UUID,
    "cancel_reason" TEXT,
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "vendor_assignments_pkey" PRIMARY KEY ("id"),
    -- What the family sees says what they would do, and who sent it.
    CONSTRAINT "vendor_assignments_shown_with_its_scope" CHECK (
        "presented_at" IS NULL OR ("scope_text" IS NOT NULL AND "presented_by" IS NOT NULL)
    ),
    -- An answer is about something the family was shown, and has its day and its person.
    CONSTRAINT "vendor_assignments_answer_is_whole" CHECK (
        CASE WHEN "client_decision" = 'none'
            THEN num_nonnulls("client_decision_at", "client_decision_by", "client_decision_comment",
                "client_decision_recorded_by", "client_decision_evidence_document_id") = 0
            ELSE "presented_at" IS NOT NULL AND "client_decision_at" IS NOT NULL AND "client_decision_by" IS NOT NULL
        END
    ),
    -- One AMPM wrote down shows how it came, in a note or by the message itself (P-9).
    CONSTRAINT "vendor_assignments_written_down_with_evidence" CHECK (
        "client_decision_recorded_by" IS NULL
        OR num_nonnulls("client_decision_comment", "client_decision_evidence_document_id") > 0
    ),
    -- Where it stands follows what the family said; AMPM cancels one whatever they said.
    CONSTRAINT "vendor_assignments_stands_by_the_answer" CHECK (
        CASE "status"
            WHEN 'option' THEN "client_decision" IN ('none', 'interested')
            WHEN 'shortlisted' THEN "client_decision" = 'shortlisted'
            WHEN 'declined' THEN "client_decision" = 'declined'
            WHEN 'cancelled' THEN "client_decision" <> 'declined'
            ELSE "client_decision" = 'selected'
        END
    ),
    CONSTRAINT "vendor_assignments_cancelled_with_a_reason" CHECK (
        ("status" = 'cancelled') = ("cancel_reason" IS NOT NULL)
    )
);

CREATE INDEX "vendor_assignments_project_id_category_id_idx" ON "vendor_assignments"("project_id", "category_id");
CREATE INDEX "vendor_assignments_vendor_id_status_idx" ON "vendor_assignments"("vendor_id", "status");
CREATE INDEX "vendor_assignments_function_id_project_id_idx" ON "vendor_assignments"("function_id", "project_id");
CREATE INDEX "vendor_assignments_category_id_idx" ON "vendor_assignments"("category_id");
CREATE INDEX "vendor_assignments_presented_by_idx" ON "vendor_assignments"("presented_by");
CREATE INDEX "vendor_assignments_client_decision_by_idx" ON "vendor_assignments"("client_decision_by");
CREATE INDEX "vendor_assignments_client_decision_recorded_by_idx" ON "vendor_assignments"("client_decision_recorded_by");
CREATE INDEX "vendor_assignments_client_decision_evidence_document_id_idx" ON "vendor_assignments"("client_decision_evidence_document_id");
CREATE INDEX "vendor_assignments_deleted_at_idx" ON "vendor_assignments"("deleted_at");
-- A vendor is offered once for the same work of the same function; one that ended can be offered again.
CREATE UNIQUE INDEX "vendor_assignments_standing_offer_key" ON "vendor_assignments"(
    "project_id", "vendor_id", "category_id", coalesce("function_id", '00000000-0000-0000-0000-000000000000'::uuid)
) WHERE "deleted_at" IS NULL AND "status" NOT IN ('declined', 'cancelled');

ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_vendor_id_fkey" FOREIGN KEY ("vendor_id") REFERENCES "vendors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "vendor_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_presented_by_fkey" FOREIGN KEY ("presented_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_client_decision_by_fkey" FOREIGN KEY ("client_decision_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_client_decision_recorded_by_fkey" FOREIGN KEY ("client_decision_recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_client_decision_evidence_document_id_fkey" FOREIGN KEY ("client_decision_evidence_document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
