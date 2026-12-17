-- The addresses AMPM no longer emails, from Resend's bounce and complaint webhook (W2 slice 2d, D-213).
-- Expand only: a new enum and table, and an index on notifications.provider_ref so a delivery report
-- finds its row. notifications is partitioned by month; the index on the parent reaches every partition,
-- DEFAULT included, and a partition the maintenance job creates later inherits it. The table is small
-- (one email or in-app row per notice), so the build's brief lock is acceptable.

-- CreateEnum
CREATE TYPE "email_suppression_reason" AS ENUM ('bounced', 'complained');

-- CreateTable
CREATE TABLE "email_suppressions" (
    "id" UUID NOT NULL,
    "address" VARCHAR(320) NOT NULL,
    "reason" "email_suppression_reason" NOT NULL,
    "webhook_event_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_suppressions_pkey" PRIMARY KEY ("id"),
    -- One row per address whatever its case: the API stores it lowercased and trimmed.
    CONSTRAINT "email_suppressions_address_normalised" CHECK ("address" = lower(btrim("address")))
);

-- CreateIndex
CREATE UNIQUE INDEX "email_suppressions_address_key" ON "email_suppressions"("address");

-- AddForeignKey
ALTER TABLE "email_suppressions" ADD CONSTRAINT "email_suppressions_webhook_event_id_fkey" FOREIGN KEY ("webhook_event_id") REFERENCES "webhook_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "notifications_provider_ref_idx" ON "notifications"("provider_ref");
