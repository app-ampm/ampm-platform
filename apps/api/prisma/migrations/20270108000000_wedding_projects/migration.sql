-- Wedding projects (module E, phase 2 slice 1a, D-304): the wedding itself, the sequence its code is drawn
-- from, and a real foreign key on the six tables that already carry a `project_id` (it was a plain column
-- until this table existed). Every wedding route answers 404 until the `weddings` feature is switched on.
-- Expand only: no column changed, no row changed. The API still deployed never writes a `project_id` on
-- five of the six; it writes one on `project_members` when staff add a client login to a wedding, and no
-- wedding exists for them to name before the API that creates one goes out. A rollback to that API leaves
-- a table it never reads.
-- The six keys are NOT VALID: Postgres checks every new row and every changed `project_id` from now on, but
-- not the rows already there, so a leftover row naming a wedding that never existed cannot stop the
-- deployment. A later migration validates them once production has been checked.
-- Locks, while the previous API still serves: Prisma 7 applies this file one statement at a time, each
-- committing on its own, and the SET below holds for every statement after it, so none waits more than 5
-- seconds for its locks. A key that is NOT VALID holds each table for an instant only. The CHECKs, the
-- sequence and NOT VALID are not expressible in schema.prisma, hence raw SQL.

SET lock_timeout = '5s';

CREATE TYPE "wedding_project_status" AS ENUM ('setup', 'planning', 'approvals', 'pre_production', 'ready', 'live', 'closure', 'closed', 'on_hold');

-- The number in a wedding's code (AMPM-2026-014). It never resets and never hands a number out twice.
CREATE SEQUENCE "wedding_project_code_seq" AS BIGINT START WITH 1 INCREMENT BY 1 NO CYCLE;

CREATE TABLE "wedding_projects" (
    "id" UUID NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "account_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "status" "wedding_project_status" NOT NULL DEFAULT 'setup',
    "date_from" DATE NOT NULL,
    "date_to" DATE NOT NULL,
    "dates_tentative" BOOLEAN NOT NULL DEFAULT true,
    "destination_id" UUID,
    "primary_hotel_id" UUID,
    "guest_estimate" INTEGER,
    "guest_estimate_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    "currency" VARCHAR(3) NOT NULL DEFAULT 'INR',
    "primary_service_agreement_id" UUID,
    "project_lead_user_id" UUID NOT NULL,
    "is_demo" BOOLEAN NOT NULL DEFAULT false,
    "on_hold_reason" TEXT,
    "closed_at" TIMESTAMPTZ(6),
    "archived_at" TIMESTAMPTZ(6),
    "archived_by" UUID,
    "client_access_until" TIMESTAMPTZ(6),
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "wedding_projects_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "wedding_projects_dates_in_order" CHECK ("date_to" >= "date_from"),
    CONSTRAINT "wedding_projects_guest_estimate_not_negative" CHECK ("guest_estimate" >= 0)
);

CREATE UNIQUE INDEX "wedding_projects_code_key" ON "wedding_projects"("code");
CREATE INDEX "wedding_projects_account_id_idx" ON "wedding_projects"("account_id");
CREATE INDEX "wedding_projects_status_date_from_idx" ON "wedding_projects"("status", "date_from");
CREATE INDEX "wedding_projects_date_from_idx" ON "wedding_projects"("date_from");
CREATE INDEX "wedding_projects_destination_id_idx" ON "wedding_projects"("destination_id");
CREATE INDEX "wedding_projects_primary_hotel_id_idx" ON "wedding_projects"("primary_hotel_id");
CREATE INDEX "wedding_projects_primary_service_agreement_id_idx" ON "wedding_projects"("primary_service_agreement_id");
CREATE INDEX "wedding_projects_project_lead_user_id_idx" ON "wedding_projects"("project_lead_user_id");
CREATE INDEX "wedding_projects_deleted_at_idx" ON "wedding_projects"("deleted_at");

ALTER TABLE "wedding_projects" ADD CONSTRAINT "wedding_projects_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "client_accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_projects" ADD CONSTRAINT "wedding_projects_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_projects" ADD CONSTRAINT "wedding_projects_primary_hotel_id_fkey" FOREIGN KEY ("primary_hotel_id") REFERENCES "hotels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_projects" ADD CONSTRAINT "wedding_projects_primary_service_agreement_id_fkey" FOREIGN KEY ("primary_service_agreement_id") REFERENCES "service_agreements"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_projects" ADD CONSTRAINT "wedding_projects_project_lead_user_id_fkey" FOREIGN KEY ("project_lead_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The records a wedding takes with it (GP-27), and its members and payments.
CREATE INDEX "saved_hotels_project_id_idx" ON "saved_hotels"("project_id");

ALTER TABLE "project_members" ADD CONSTRAINT "project_members_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "service_agreements" ADD CONSTRAINT "service_agreements_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "saved_hotels" ADD CONSTRAINT "saved_hotels_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "hotel_enquiries" ADD CONSTRAINT "hotel_enquiries_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "booking_milestones" ADD CONSTRAINT "booking_milestones_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
ALTER TABLE "payments" ADD CONSTRAINT "payments_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE NOT VALID;
