-- The demo opens by itself for whoever confirms their mobile or email on the website (D-442).
-- Expand only: a table, two columns that may be empty, a value and an index.

SET lock_timeout = '5s';

ALTER TYPE "AuthTokenPurpose" ADD VALUE 'demo_entry';

CREATE TYPE "contact_proof" AS ENUM ('mobile', 'email', 'either');

ALTER TABLE "leads"
    ADD COLUMN "contact_confirmed_at" TIMESTAMPTZ(6),
    ADD COLUMN "contact_confirmed_by" "contact_proof",
    ADD CONSTRAINT "leads_contact_confirmed_check"
        CHECK (("contact_confirmed_at" IS NULL) = ("contact_confirmed_by" IS NULL));

CREATE TABLE "demo_requests" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "phone" VARCHAR(32),
    "email" VARCHAR(255),
    "code_hmac" VARCHAR(64) NOT NULL,
    "code_expires_at" TIMESTAMPTZ(6) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "codes_sent" INTEGER NOT NULL DEFAULT 1,
    "confirmed_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),
    "sales_told_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "demo_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "demo_requests_attempts_check" CHECK ("attempts" BETWEEN 0 AND 5),
    -- An open request has somewhere its code went; one that is over keeps no address.
    CONSTRAINT "demo_requests_addresses_check" CHECK (
        CASE
            WHEN "confirmed_at" IS NULL AND "ended_at" IS NULL THEN "phone" IS NOT NULL OR "email" IS NOT NULL
            ELSE "phone" IS NULL AND "email" IS NULL
        END
    )
);

CREATE INDEX "demo_requests_lead_id_idx" ON "demo_requests"("lead_id");
CREATE INDEX "demo_requests_created_at_idx" ON "demo_requests"("created_at");
CREATE INDEX "demo_requests_deleted_at_idx" ON "demo_requests"("deleted_at");

ALTER TABLE "demo_requests" ADD CONSTRAINT "demo_requests_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "account_contacts_email_idx" ON "account_contacts"("email");
