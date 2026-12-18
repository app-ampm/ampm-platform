-- D-239: the gateway's settlement lines and what reconciliation found (TW-80, W7 slice 7e-1).
-- CreateEnum
CREATE TYPE "SettlementLineType" AS ENUM ('payment', 'refund', 'transfer', 'adjustment', 'other');

-- CreateEnum
CREATE TYPE "ReconciliationItemKind" AS ENUM ('not_in_ampm', 'differs', 'not_settled');

-- CreateEnum
CREATE TYPE "ReconciliationItemStatus" AS ENUM ('open', 'resolved', 'cleared');

-- CreateTable
CREATE TABLE "gateway_settlement_lines" (
    "id" UUID NOT NULL,
    "provider" VARCHAR(64) NOT NULL,
    "entity_id" VARCHAR(255) NOT NULL,
    "line_type" "SettlementLineType" NOT NULL,
    "order_id" VARCHAR(255),
    "settlement_id" VARCHAR(255),
    "amount" DECIMAL(14,2) NOT NULL,
    "fee" DECIMAL(14,2),
    "tax" DECIMAL(14,2),
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "settled_at" TIMESTAMPTZ(6),
    "report_date" DATE NOT NULL,
    "payment_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "gateway_settlement_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reconciliation_items" (
    "id" UUID NOT NULL,
    "kind" "ReconciliationItemKind" NOT NULL,
    "status" "ReconciliationItemStatus" NOT NULL DEFAULT 'open',
    "settlement_line_id" UUID,
    "payment_id" UUID,
    "detected_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolution_note" TEXT,
    "resolved_at" TIMESTAMPTZ(6),
    "resolved_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "reconciliation_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "gateway_settlement_lines_payment_id_idx" ON "gateway_settlement_lines"("payment_id");

-- CreateIndex
CREATE INDEX "gateway_settlement_lines_order_id_idx" ON "gateway_settlement_lines"("order_id");

-- CreateIndex
CREATE INDEX "gateway_settlement_lines_report_date_idx" ON "gateway_settlement_lines"("report_date");

-- CreateIndex
CREATE INDEX "gateway_settlement_lines_deleted_at_idx" ON "gateway_settlement_lines"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "gateway_settlement_lines_provider_entity_id_key" ON "gateway_settlement_lines"("provider", "entity_id");

-- CreateIndex
CREATE INDEX "reconciliation_items_status_kind_idx" ON "reconciliation_items"("status", "kind");

-- CreateIndex
CREATE INDEX "reconciliation_items_settlement_line_id_idx" ON "reconciliation_items"("settlement_line_id");

-- CreateIndex
CREATE INDEX "reconciliation_items_payment_id_idx" ON "reconciliation_items"("payment_id");

-- CreateIndex
CREATE INDEX "reconciliation_items_resolved_by_idx" ON "reconciliation_items"("resolved_by");

-- CreateIndex
CREATE INDEX "reconciliation_items_deleted_at_idx" ON "reconciliation_items"("deleted_at");

-- CreateIndex
CREATE UNIQUE INDEX "reconciliation_items_kind_settlement_line_id_key" ON "reconciliation_items"("kind", "settlement_line_id");

-- CreateIndex
CREATE UNIQUE INDEX "reconciliation_items_kind_payment_id_key" ON "reconciliation_items"("kind", "payment_id");

-- AddForeignKey
ALTER TABLE "gateway_settlement_lines" ADD CONSTRAINT "gateway_settlement_lines_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reconciliation_items" ADD CONSTRAINT "reconciliation_items_settlement_line_id_fkey" FOREIGN KEY ("settlement_line_id") REFERENCES "gateway_settlement_lines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reconciliation_items" ADD CONSTRAINT "reconciliation_items_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

