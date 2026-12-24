-- A wedding's contracts, and what AMPM spent on each line of its budget (phase 2 slice 3c, data-model §9, D-324).
-- Expand only. The two tables are new. `budget_lines` comes with this phase, so nothing that runs today holds it.
-- `booking_milestones` is Phase 1's: its key is NOT VALID, which checks every new or changed `contract_id` and
-- reads no row it has, so the lock on that busy table is held for an instant. The app has only ever sent null there.

SET lock_timeout = '5s';

CREATE TYPE "contract_party" AS ENUM ('client', 'vendor', 'hotel');
CREATE TYPE "contract_status" AS ENUM ('draft', 'sent', 'signed', 'active', 'completed', 'terminated');

CREATE TABLE "contracts" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "party_type" "contract_party" NOT NULL,
    "hotel_id" UUID,
    "vendor_name" VARCHAR(255),
    "hotel_enquiry_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "start_date" DATE,
    "end_date" DATE,
    "status" "contract_status" NOT NULL DEFAULT 'draft',
    "signed_at" DATE,
    "document_id" UUID,
    "end_reason" TEXT,
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "contracts_amount_not_negative" CHECK ("amount" >= 0),
    CONSTRAINT "contracts_other_side_named" CHECK (
        ("party_type" = 'hotel') = ("hotel_id" IS NOT NULL)
        AND ("party_type" = 'vendor') = ("vendor_name" IS NOT NULL)
    ),
    CONSTRAINT "contracts_enquiry_with_a_hotel" CHECK ("hotel_enquiry_id" IS NULL OR "party_type" = 'hotel'),
    CONSTRAINT "contracts_days_in_order" CHECK ("end_date" >= "start_date"),
    CONSTRAINT "contracts_signed_with_its_paper" CHECK (
        "status" NOT IN ('signed', 'active', 'completed')
        OR ("signed_at" IS NOT NULL AND "document_id" IS NOT NULL)
    ),
    CONSTRAINT "contracts_ended_with_a_reason" CHECK (("status" = 'terminated') = ("end_reason" IS NOT NULL))
);

CREATE TABLE "cost_entries" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "budget_line_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "incurred_at" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "cost_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "cost_entries_amount_above_zero" CHECK ("amount" > 0)
);

ALTER TABLE "budget_lines" ADD COLUMN "contract_id" UUID;
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_committed_by_a_contract" CHECK (
    "status" <> 'committed' OR "contract_id" IS NOT NULL
);

CREATE UNIQUE INDEX "contracts_id_project_id_key" ON "contracts"("id", "project_id");
CREATE INDEX "contracts_project_id_party_type_idx" ON "contracts"("project_id", "party_type");
CREATE INDEX "contracts_hotel_id_idx" ON "contracts"("hotel_id");
CREATE INDEX "contracts_hotel_enquiry_id_idx" ON "contracts"("hotel_enquiry_id");
CREATE INDEX "contracts_document_id_idx" ON "contracts"("document_id");
CREATE INDEX "contracts_deleted_at_idx" ON "contracts"("deleted_at");
CREATE UNIQUE INDEX "budget_lines_id_project_id_key" ON "budget_lines"("id", "project_id");
CREATE INDEX "budget_lines_contract_id_project_id_idx" ON "budget_lines"("contract_id", "project_id");
CREATE INDEX "cost_entries_project_id_idx" ON "cost_entries"("project_id");
CREATE INDEX "cost_entries_budget_line_id_project_id_idx" ON "cost_entries"("budget_line_id", "project_id");
CREATE INDEX "cost_entries_deleted_at_idx" ON "cost_entries"("deleted_at");

ALTER TABLE "contracts" ADD CONSTRAINT "contracts_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_hotel_id_fkey" FOREIGN KEY ("hotel_id") REFERENCES "hotels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_hotel_enquiry_id_fkey" FOREIGN KEY ("hotel_enquiry_id") REFERENCES "hotel_enquiries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_contract_id_project_id_fkey" FOREIGN KEY ("contract_id", "project_id") REFERENCES "contracts"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cost_entries" ADD CONSTRAINT "cost_entries_budget_line_id_project_id_fkey" FOREIGN KEY ("budget_line_id", "project_id") REFERENCES "budget_lines"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "booking_milestones" ADD CONSTRAINT "booking_milestones_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
