-- Approvals (phase 2 slice 2a, data-model §11, D-317). Expand only: two new tables, and the foreign key that
-- hotel_proposals.approval_id has waited for. Nothing has ever written that column, so every row is null and
-- the key and its index are checked at once.

SET lock_timeout = '5s';

CREATE TYPE "approval_record_type" AS ENUM ('vendor_proposal', 'hotel_proposal', 'design_version', 'menu_version', 'invitation_version', 'budget_line', 'contract', 'client_request');
CREATE TYPE "approval_status" AS ENUM ('draft', 'submitted', 'revision_requested', 'approved', 'rejected', 'superseded');
CREATE TYPE "approval_answer" AS ENUM ('approved', 'revision_requested', 'rejected');

CREATE TABLE "approvals" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "record_type" "approval_record_type" NOT NULL,
    "record_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "requested_by_user_id" UUID NOT NULL,
    "requested_at" TIMESTAMPTZ(6) NOT NULL,
    "answer_by" DATE NOT NULL,
    "reminded_at" TIMESTAMPTZ(6),
    "required_decisions" INTEGER NOT NULL DEFAULT 1,
    "status" "approval_status" NOT NULL DEFAULT 'draft',
    "decided_at" TIMESTAMPTZ(6),
    "superseded_by_approval_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "approvals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "approvals_version_from_one" CHECK ("version_number" >= 1),
    CONSTRAINT "approvals_needs_an_answer" CHECK ("required_decisions" >= 1),
    -- One that was replaced keeps the date it was answered on, if it was; the others say by their status.
    CONSTRAINT "approvals_answered_with_its_date" CHECK (
        "status" = 'superseded'
        OR ("status" IN ('revision_requested', 'approved', 'rejected')) = ("decided_at" IS NOT NULL)
    ),
    CONSTRAINT "approvals_replaced_when_superseded" CHECK (
        "superseded_by_approval_id" IS NULL OR "status" = 'superseded'
    )
);

CREATE TABLE "approval_decisions" (
    "id" UUID NOT NULL,
    "approval_id" UUID NOT NULL,
    "approver_user_id" UUID NOT NULL,
    "decision" "approval_answer" NOT NULL,
    "comment" VARCHAR(10000),
    "decided_at" TIMESTAMPTZ(6) NOT NULL,
    "recorded_on_behalf_by" UUID,
    "evidence_document_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "approval_decisions_pkey" PRIMARY KEY ("id"),
    -- Q5: AMPM writes an answer down for someone only with a note of how it came, or the document itself.
    CONSTRAINT "approval_decisions_on_behalf_is_shown" CHECK (
        "recorded_on_behalf_by" IS NULL OR "comment" IS NOT NULL OR "evidence_document_id" IS NOT NULL
    ),
    CONSTRAINT "approval_decisions_evidence_is_ampms" CHECK (
        "evidence_document_id" IS NULL OR "recorded_on_behalf_by" IS NOT NULL
    )
);

CREATE INDEX "approvals_project_id_status_idx" ON "approvals"("project_id", "status");
CREATE INDEX "approvals_status_answer_by_idx" ON "approvals"("status", "answer_by");
CREATE INDEX "approvals_record_type_record_id_idx" ON "approvals"("record_type", "record_id");
CREATE INDEX "approvals_requested_by_user_id_idx" ON "approvals"("requested_by_user_id");
CREATE INDEX "approvals_superseded_by_approval_id_idx" ON "approvals"("superseded_by_approval_id");
CREATE INDEX "approvals_deleted_at_idx" ON "approvals"("deleted_at");
CREATE UNIQUE INDEX "approvals_one_waiting_per_record" ON "approvals"("record_type", "record_id")
    WHERE "status" IN ('draft', 'submitted') AND "deleted_at" IS NULL;
CREATE UNIQUE INDEX "approval_decisions_approval_id_approver_user_id_key" ON "approval_decisions"("approval_id", "approver_user_id");
CREATE INDEX "approval_decisions_approver_user_id_idx" ON "approval_decisions"("approver_user_id");
CREATE INDEX "approval_decisions_recorded_on_behalf_by_idx" ON "approval_decisions"("recorded_on_behalf_by");
CREATE INDEX "approval_decisions_evidence_document_id_idx" ON "approval_decisions"("evidence_document_id");
CREATE INDEX "approval_decisions_deleted_at_idx" ON "approval_decisions"("deleted_at");

ALTER TABLE "approvals" ADD CONSTRAINT "approvals_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_requested_by_user_id_fkey" FOREIGN KEY ("requested_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_superseded_by_approval_id_fkey" FOREIGN KEY ("superseded_by_approval_id") REFERENCES "approvals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "approval_decisions" ADD CONSTRAINT "approval_decisions_approval_id_fkey" FOREIGN KEY ("approval_id") REFERENCES "approvals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "approval_decisions" ADD CONSTRAINT "approval_decisions_approver_user_id_fkey" FOREIGN KEY ("approver_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "approval_decisions" ADD CONSTRAINT "approval_decisions_recorded_on_behalf_by_fkey" FOREIGN KEY ("recorded_on_behalf_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "approval_decisions" ADD CONSTRAINT "approval_decisions_evidence_document_id_fkey" FOREIGN KEY ("evidence_document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "hotel_proposals_approval_id_key" ON "hotel_proposals"("approval_id");
ALTER TABLE "hotel_proposals" ADD CONSTRAINT "hotel_proposals_approval_id_fkey" FOREIGN KEY ("approval_id") REFERENCES "approvals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
