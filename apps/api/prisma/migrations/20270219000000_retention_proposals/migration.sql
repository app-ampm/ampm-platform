-- What was kept long enough, proposed to a Super Admin (phase 3 slice 7d, AC-15.8, AC-27.3, D-395). Expand only: a table
-- of its own, and two columns that say when an enquiry came to nothing and when all that said who it was from went.

SET lock_timeout = '5s';

ALTER TABLE "leads" ADD COLUMN "closed_at" TIMESTAMPTZ(6);
ALTER TABLE "leads" ADD COLUMN "erased_at" TIMESTAMPTZ(6);

-- A closed enquiry is never edited again, so the day it was last touched is the day it was closed, or a later one.
UPDATE "leads" SET "closed_at" = "updated_at" WHERE "status" = 'closed';

ALTER TABLE "leads" ADD CONSTRAINT "leads_erased_holds_nothing" CHECK (
    "erased_at" IS NULL OR (
        "status" = 'closed'
        AND "name" = 'Erased'
        AND num_nonnulls("email", "phone", "contact_preference", "destination_text", "requirements") = 0
    )
) NOT VALID;
ALTER TABLE "leads" VALIDATE CONSTRAINT "leads_erased_holds_nothing";

CREATE TYPE "retention_kind" AS ENUM ('identity_documents', 'guests', 'leads');
CREATE TYPE "retention_status" AS ENUM ('open', 'kept', 'approved', 'lapsed');

CREATE TABLE "retention_proposals" (
    "id" UUID NOT NULL,
    "kind" "retention_kind" NOT NULL,
    "project_id" UUID,
    "lead_id" UUID,
    "status" "retention_status" NOT NULL DEFAULT 'open',
    "goes_on" DATE NOT NULL,
    "item_count" INTEGER NOT NULL,
    "reminded_at" TIMESTAMPTZ(6),
    "decided_by" UUID,
    "decided_at" TIMESTAMPTZ(6),
    "kept_until" DATE,
    "kept_reason" VARCHAR(300),
    "finished_at" TIMESTAMPTZ(6),
    "erased_count" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "retention_proposals_pkey" PRIMARY KEY ("id"),
    -- An enquiry's is of an enquiry, and any other of a wedding.
    CONSTRAINT "retention_proposals_subject_check" CHECK (
        ("kind" = 'leads') = ("lead_id" IS NOT NULL) AND ("lead_id" IS NULL) = ("project_id" IS NOT NULL)
    ),
    -- Nothing is kept longer, and nothing goes, without somebody who said so (Q8, Q17). One that lapsed after it was kept
    -- still says who kept it, until when and why.
    CONSTRAINT "retention_proposals_decided_check" CHECK (
        CASE "status"
            WHEN 'open' THEN "decided_by" IS NULL
            WHEN 'lapsed' THEN TRUE
            ELSE "decided_by" IS NOT NULL
        END
        AND ("decided_by" IS NULL) = ("decided_at" IS NULL)
    ),
    CONSTRAINT "retention_proposals_kept_check" CHECK (
        CASE "status"
            WHEN 'kept' THEN "kept_until" IS NOT NULL
            WHEN 'lapsed' THEN ("kept_until" IS NULL) = ("decided_by" IS NULL)
            ELSE "kept_until" IS NULL
        END
        AND ("kept_until" IS NULL) = ("kept_reason" IS NULL)
    ),
    CONSTRAINT "retention_proposals_finished_check" CHECK (
        ("finished_at" IS NULL OR "status" = 'approved') AND ("finished_at" IS NULL) = ("erased_count" IS NULL)
    ),
    CONSTRAINT "retention_proposals_counts_check" CHECK ("item_count" >= 0 AND "erased_count" >= 0)
);

CREATE INDEX "retention_proposals_status_goes_on_idx" ON "retention_proposals"("status", "goes_on");
CREATE INDEX "retention_proposals_project_id_idx" ON "retention_proposals"("project_id");
CREATE INDEX "retention_proposals_lead_id_idx" ON "retention_proposals"("lead_id");
CREATE INDEX "retention_proposals_decided_by_idx" ON "retention_proposals"("decided_by");

-- One that waits for each wedding's documents, each wedding's guests, and each enquiry.
CREATE UNIQUE INDEX "retention_proposals_one_open" ON "retention_proposals"("kind", COALESCE("project_id", "lead_id"))
    WHERE "status" = 'open';

ALTER TABLE "retention_proposals" ADD CONSTRAINT "retention_proposals_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "retention_proposals" ADD CONSTRAINT "retention_proposals_lead_id_fkey"
    FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "retention_proposals" ADD CONSTRAINT "retention_proposals_decided_by_fkey"
    FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
