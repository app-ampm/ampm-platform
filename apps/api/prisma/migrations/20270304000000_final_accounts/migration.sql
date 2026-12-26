-- What a wedding came to in the end (phase 4, slice 6b, TW-84, D-426). Expand only: one new table, and the family's
-- closing statement as one more type of document.

SET lock_timeout = '5s';

-- CreateEnum
CREATE TYPE "FinalAccountStatus" AS ENUM ('draft', 'reconciled', 'approved');

-- AlterEnum
ALTER TYPE "DocumentType" ADD VALUE 'closing_statement';

-- CreateTable
CREATE TABLE "project_final_accounts" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "status" "FinalAccountStatus" NOT NULL DEFAULT 'draft',
    "total_client_billed" DECIMAL(14,2),
    "total_client_paid" DECIMAL(14,2),
    "total_hotel_cost" DECIMAL(14,2),
    "total_vendor_cost" DECIMAL(14,2),
    "total_other_cost" DECIMAL(14,2),
    "reconciled_by" UUID,
    "reconciled_at" TIMESTAMPTZ(6),
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "returned_by" UUID,
    "returned_at" TIMESTAMPTZ(6),
    "return_reason" VARCHAR(300),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,

    CONSTRAINT "project_final_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "project_final_accounts_project_id_key" ON "project_final_accounts"("project_id");

-- CreateIndex
CREATE INDEX "project_final_accounts_reconciled_by_idx" ON "project_final_accounts"("reconciled_by");

-- CreateIndex
CREATE INDEX "project_final_accounts_approved_by_idx" ON "project_final_accounts"("approved_by");

-- CreateIndex
CREATE INDEX "project_final_accounts_returned_by_idx" ON "project_final_accounts"("returned_by");

-- AddForeignKey
ALTER TABLE "project_final_accounts" ADD CONSTRAINT "project_final_accounts_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_final_accounts" ADD CONSTRAINT "project_final_accounts_reconciled_by_fkey" FOREIGN KEY ("reconciled_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_final_accounts" ADD CONSTRAINT "project_final_accounts_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_final_accounts" ADD CONSTRAINT "project_final_accounts_returned_by_fkey" FOREIGN KEY ("returned_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- The totals, and who prepared it, are kept exactly while it is no draft.
ALTER TABLE "project_final_accounts" ADD CONSTRAINT "project_final_accounts_prepared" CHECK (
  num_nonnulls(
    "total_client_billed", "total_client_paid", "total_hotel_cost", "total_vendor_cost", "total_other_cost",
    "reconciled_by", "reconciled_at"
  ) = CASE WHEN "status" = 'draft' THEN 0 ELSE 7 END
);

ALTER TABLE "project_final_accounts" ADD CONSTRAINT "project_final_accounts_approved" CHECK (
  num_nonnulls("approved_by", "approved_at") = CASE WHEN "status" = 'approved' THEN 2 ELSE 0 END
);

-- Whoever sends it back says why, and that is gone once it is prepared again.
ALTER TABLE "project_final_accounts" ADD CONSTRAINT "project_final_accounts_returned" CHECK (
  num_nonnulls("returned_by", "returned_at", "return_reason") IN (0, 3)
  AND ("status" = 'draft' OR "return_reason" IS NULL)
);
