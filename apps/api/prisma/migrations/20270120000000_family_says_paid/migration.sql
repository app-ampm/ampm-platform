-- A wedding's family says it has paid (phase 2 slice 3e, data-model §9, D-326): when, and which of them. It tells
-- Finance and moves no money, so it stands only while an invoice waits. Expand only, on a table that comes with this
-- phase; the document type is the budget statement AMPM makes for the family, and nothing here uses it yet.

SET lock_timeout = '5s';

ALTER TYPE "DocumentType" ADD VALUE 'budget_statement';

ALTER TABLE "payment_milestones"
    ADD COLUMN "said_paid_at" TIMESTAMPTZ(6),
    ADD COLUMN "said_paid_by" UUID,
    ADD CONSTRAINT "payment_milestones_said_paid_by_somebody" CHECK (("said_paid_at" IS NULL) = ("said_paid_by" IS NULL)),
    ADD CONSTRAINT "payment_milestones_said_paid_while_invoiced" CHECK ("said_paid_at" IS NULL OR "status" = 'invoiced');

CREATE INDEX "payment_milestones_said_paid_by_idx" ON "payment_milestones"("said_paid_by");

ALTER TABLE "payment_milestones" ADD CONSTRAINT "payment_milestones_said_paid_by_fkey" FOREIGN KEY ("said_paid_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
