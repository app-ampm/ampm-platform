-- What a wedding's vendor brings and when it is finished, the vendor a contract or an invoice is for, and whether the
-- family may ring it (phase 2 slice 4f, module H, data-model §10, D-335). Expand only: one new table, and columns that
-- are empty or false until used.

SET lock_timeout = '5s';

ALTER TABLE "vendor_assignments"
    ADD COLUMN "share_contact" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "completion_confirmed_at" TIMESTAMPTZ(6),
    ADD COLUMN "completion_confirmed_by" UUID;

-- The family rings nobody it has not chosen, or that AMPM took off the wedding.
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_contact_of_a_chosen_one" CHECK (
    NOT "share_contact" OR "status" IN ('selected', 'contracted', 'delivering', 'completed')
);
-- A finished one says who said so, and when.
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_finished_by_somebody" CHECK (
    ("status" = 'completed') = ("completion_confirmed_at" IS NOT NULL)
    AND ("completion_confirmed_at" IS NULL) = ("completion_confirmed_by" IS NULL)
);
CREATE INDEX "vendor_assignments_completion_confirmed_by_idx" ON "vendor_assignments"("completion_confirmed_by");
ALTER TABLE "vendor_assignments" ADD CONSTRAINT "vendor_assignments_completion_confirmed_by_fkey" FOREIGN KEY ("completion_confirmed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The vendor of the wedding a contract is with. Its name stays beside it, as the paper has it.
ALTER TABLE "contracts" ADD COLUMN "vendor_assignment_id" UUID;
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_option_with_a_vendor" CHECK (
    "vendor_assignment_id" IS NULL OR "party_type" = 'vendor'
);
CREATE INDEX "contracts_vendor_assignment_id_project_id_idx" ON "contracts"("vendor_assignment_id", "project_id");
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_vendor_assignment_id_project_id_fkey" FOREIGN KEY ("vendor_assignment_id", "project_id") REFERENCES "vendor_assignments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- And the one an invoice is from.
ALTER TABLE "invoices" ADD COLUMN "vendor_assignment_id" UUID;
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_option_from_a_vendor" CHECK (
    "vendor_assignment_id" IS NULL OR "direction" = 'received_from_vendor'
);
CREATE INDEX "invoices_vendor_assignment_id_project_id_idx" ON "invoices"("vendor_assignment_id", "project_id");
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_vendor_assignment_id_project_id_fkey" FOREIGN KEY ("vendor_assignment_id", "project_id") REFERENCES "vendor_assignments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TYPE "vendor_deliverable_status" AS ENUM ('pending', 'in_progress', 'delivered', 'accepted', 'rejected');

CREATE TABLE "vendor_deliverables" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "vendor_assignment_id" UUID NOT NULL,
    "function_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "due_date" DATE,
    "due_time" TIME(0),
    "status" "vendor_deliverable_status" NOT NULL DEFAULT 'pending',
    "notes" TEXT,
    "delivered_at" TIMESTAMPTZ(6),
    "delivered_by" UUID,
    "accepted_at" TIMESTAMPTZ(6),
    "accepted_by" UUID,
    "to_put_right" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "vendor_deliverables_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vendor_deliverables_time_has_its_day" CHECK ("due_time" IS NULL OR "due_date" IS NOT NULL),
    -- One that came says when and to whom; one accepted, who found it right; and nothing else says either.
    CONSTRAINT "vendor_deliverables_delivered_to_somebody" CHECK (
        num_nonnulls("delivered_at", "delivered_by") IN (0, 2)
        AND ("status" NOT IN ('delivered', 'accepted') OR "delivered_at" IS NOT NULL)
        AND ("status" NOT IN ('pending', 'in_progress') OR "delivered_at" IS NULL)
    ),
    CONSTRAINT "vendor_deliverables_accepted_by_somebody" CHECK (
        num_nonnulls("accepted_at", "accepted_by") = CASE WHEN "status" = 'accepted' THEN 2 ELSE 0 END
    ),
    CONSTRAINT "vendor_deliverables_sent_back_with_a_reason" CHECK (
        ("status" = 'rejected') = ("to_put_right" IS NOT NULL)
    )
);

CREATE INDEX "vendor_deliverables_vendor_assignment_id_project_id_idx" ON "vendor_deliverables"("vendor_assignment_id", "project_id");
CREATE INDEX "vendor_deliverables_function_id_project_id_idx" ON "vendor_deliverables"("function_id", "project_id");
CREATE INDEX "vendor_deliverables_delivered_by_idx" ON "vendor_deliverables"("delivered_by");
CREATE INDEX "vendor_deliverables_accepted_by_idx" ON "vendor_deliverables"("accepted_by");
CREATE INDEX "vendor_deliverables_deleted_at_idx" ON "vendor_deliverables"("deleted_at");

ALTER TABLE "vendor_deliverables" ADD CONSTRAINT "vendor_deliverables_vendor_assignment_id_project_id_fkey" FOREIGN KEY ("vendor_assignment_id", "project_id") REFERENCES "vendor_assignments"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_deliverables" ADD CONSTRAINT "vendor_deliverables_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_deliverables" ADD CONSTRAINT "vendor_deliverables_delivered_by_fkey" FOREIGN KEY ("delivered_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "vendor_deliverables" ADD CONSTRAINT "vendor_deliverables_accepted_by_fkey" FOREIGN KEY ("accepted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
