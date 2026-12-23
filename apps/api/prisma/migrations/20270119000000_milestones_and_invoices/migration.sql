-- What a wedding's client pays, milestone by milestone, and the invoices on both sides (phase 2 slice 3d,
-- data-model §§5 and 9, D-325). Expand only. The two tables are new, and `cost_entries` comes with this phase.
-- `payments` is Phase 1's: its key and its check are NOT VALID, which looks at every new or changed refund and
-- reads no row it has. No refund has ever been written there.

SET lock_timeout = '5s';

CREATE TYPE "payment_milestone_status" AS ENUM ('pending', 'invoiced', 'paid', 'waived');
CREATE TYPE "invoice_direction" AS ENUM ('issued_to_client', 'received_from_vendor', 'received_from_hotel');
CREATE TYPE "invoice_status" AS ENUM ('draft', 'issued', 'partially_paid', 'paid', 'cancelled');

CREATE TABLE "payment_milestones" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "amount" DECIMAL(14,2),
    "due_date" DATE,
    "status" "payment_milestone_status" NOT NULL DEFAULT 'pending',
    "waive_reason" TEXT,
    "reminded_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "payment_milestones_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "payment_milestones_amount_above_zero" CHECK ("amount" > 0),
    CONSTRAINT "payment_milestones_settled_at_an_amount" CHECK ("status" NOT IN ('invoiced', 'paid') OR "amount" IS NOT NULL),
    CONSTRAINT "payment_milestones_waived_with_a_reason" CHECK (("status" = 'waived') = ("waive_reason" IS NOT NULL))
);

CREATE TABLE "invoices" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "direction" "invoice_direction" NOT NULL,
    "payment_milestone_id" UUID,
    "hotel_id" UUID,
    "vendor_name" VARCHAR(255),
    "invoice_number" VARCHAR(100) NOT NULL,
    "issue_date" DATE NOT NULL,
    "due_date" DATE NOT NULL,
    "total_amount" DECIMAL(14,2) NOT NULL,
    "status" "invoice_status" NOT NULL,
    "sent_at" TIMESTAMPTZ(6),
    "document_id" UUID,
    "cancel_reason" TEXT,
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "invoices_amount_above_zero" CHECK ("total_amount" > 0),
    CONSTRAINT "invoices_days_in_order" CHECK ("due_date" >= "issue_date"),
    CONSTRAINT "invoices_other_side_named" CHECK (
        ("direction" = 'issued_to_client') = ("payment_milestone_id" IS NOT NULL)
        AND ("direction" = 'received_from_hotel') = ("hotel_id" IS NOT NULL)
        AND ("direction" = 'received_from_vendor') = ("vendor_name" IS NOT NULL)
    ),
    CONSTRAINT "invoices_sent_with_its_paper" CHECK (
        "direction" <> 'issued_to_client'
        OR "status" IN ('draft', 'cancelled')
        OR ("sent_at" IS NOT NULL AND "document_id" IS NOT NULL)
    ),
    CONSTRAINT "invoices_received_never_a_draft" CHECK (
        "direction" = 'issued_to_client' OR ("status" <> 'draft' AND "sent_at" IS NULL)
    ),
    CONSTRAINT "invoices_cancelled_with_a_reason" CHECK (("status" = 'cancelled') = ("cancel_reason" IS NOT NULL))
);

ALTER TABLE "cost_entries" ADD COLUMN "invoice_id" UUID;

CREATE UNIQUE INDEX "payment_milestones_id_project_id_key" ON "payment_milestones"("id", "project_id");
CREATE INDEX "payment_milestones_project_id_idx" ON "payment_milestones"("project_id");
CREATE INDEX "payment_milestones_status_due_date_idx" ON "payment_milestones"("status", "due_date");
CREATE INDEX "payment_milestones_deleted_at_idx" ON "payment_milestones"("deleted_at");
CREATE UNIQUE INDEX "invoices_id_project_id_key" ON "invoices"("id", "project_id");
CREATE INDEX "invoices_project_id_direction_idx" ON "invoices"("project_id", "direction");
CREATE INDEX "invoices_direction_status_due_date_idx" ON "invoices"("direction", "status", "due_date");
CREATE INDEX "invoices_payment_milestone_id_project_id_idx" ON "invoices"("payment_milestone_id", "project_id");
CREATE INDEX "invoices_hotel_id_idx" ON "invoices"("hotel_id");
CREATE INDEX "invoices_document_id_idx" ON "invoices"("document_id");
CREATE INDEX "invoices_deleted_at_idx" ON "invoices"("deleted_at");
-- A milestone has one invoice that stands, AMPM's own numbers are each used once, and a wedding takes a hotel's or
-- a vendor's invoice once, so nobody pays it twice. A cancelled one leaves its place and its number.
CREATE UNIQUE INDEX "invoices_standing_milestone_key" ON "invoices"("payment_milestone_id")
    WHERE "status" <> 'cancelled' AND "deleted_at" IS NULL;
CREATE UNIQUE INDEX "invoices_standing_issued_number_key" ON "invoices"(upper("invoice_number"))
    WHERE "direction" = 'issued_to_client' AND "status" <> 'cancelled' AND "deleted_at" IS NULL;
CREATE UNIQUE INDEX "invoices_standing_received_number_key" ON "invoices"("project_id", "hotel_id", upper("vendor_name"), upper("invoice_number")) NULLS NOT DISTINCT
    WHERE "direction" <> 'issued_to_client' AND "status" <> 'cancelled' AND "deleted_at" IS NULL;
CREATE UNIQUE INDEX "cost_entries_standing_invoice_key" ON "cost_entries"("invoice_id") WHERE "deleted_at" IS NULL;
CREATE INDEX "cost_entries_invoice_id_project_id_idx" ON "cost_entries"("invoice_id", "project_id");
CREATE INDEX "payments_refund_of_payment_id_idx" ON "payments"("refund_of_payment_id");

ALTER TABLE "payment_milestones" ADD CONSTRAINT "payment_milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_payment_milestone_id_project_id_fkey" FOREIGN KEY ("payment_milestone_id", "project_id") REFERENCES "payment_milestones"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_invoice_id_project_id_fkey" FOREIGN KEY ("invoice_id", "project_id") REFERENCES "invoices"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "payments" ADD CONSTRAINT "payments_refund_of_payment_id_fkey" FOREIGN KEY ("refund_of_payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "payments" ADD CONSTRAINT "payments_refund_goes_out" CHECK ("refund_of_payment_id" IS NULL OR "direction" = 'outbound') NOT VALID;
