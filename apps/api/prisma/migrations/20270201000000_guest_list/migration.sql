-- The guest list of a wedding: its households, the people in them, what each was asked to and answered, and how the
-- wedding asks (phase 3 slice 1a, module J, data-model §12, D-354). Expand only: four new tables, empty until AMPM
-- switches the guest list on (`feature.flags.guests`).

SET lock_timeout = '5s';

CREATE TYPE "guest_side" AS ENUM ('bride', 'groom', 'both', 'other');
CREATE TYPE "guest_source" AS ENUM ('client_list', 'ampm_entry', 'self_added', 'import');
CREATE TYPE "household_language" AS ENUM ('en', 'hi');
CREATE TYPE "guest_age_band" AS ENUM ('adult', 'child', 'infant');
CREATE TYPE "dietary_preference" AS ENUM ('veg', 'non_veg', 'jain', 'vegan', 'eggetarian', 'other');
CREATE TYPE "guest_status" AS ENUM ('draft', 'invited', 'confirmed', 'removed');
CREATE TYPE "attendance_status" AS ENUM ('no_response', 'attending', 'not_attending', 'tentative');
CREATE TYPE "attendance_source" AS ENUM ('self_service', 'ampm_call', 'client', 'import');

CREATE TABLE "family_groups" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "side" "guest_side" NOT NULL,
    "tier" VARCHAR(60),
    "language" "household_language" NOT NULL DEFAULT 'en',
    "invited_by_contact_id" UUID,
    "max_additional_guests" INTEGER NOT NULL DEFAULT 0,
    "source" "guest_source" NOT NULL,
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "family_groups_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "family_groups_allowance_not_negative" CHECK ("max_additional_guests" >= 0)
);

CREATE TABLE "guests" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "family_group_id" UUID NOT NULL,
    "salutation" VARCHAR(32),
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100),
    "relation_to_couple" VARCHAR(255),
    "age_band" "guest_age_band" NOT NULL DEFAULT 'adult',
    "age" SMALLINT,
    "is_group_primary" BOOLEAN NOT NULL DEFAULT false,
    "email" VARCHAR(255),
    "phone" VARCHAR(32),
    "whatsapp_number" VARCHAR(32),
    "city" VARCHAR(100),
    "country" VARCHAR(100),
    "dietary_preference" "dietary_preference",
    "allergies_text" TEXT,
    "accessibility_needs" TEXT,
    "special_requests" TEXT,
    "status" "guest_status" NOT NULL DEFAULT 'draft',
    "source" "guest_source" NOT NULL,
    "internal_notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "guests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "guests_only_a_child_has_an_age" CHECK ("age" IS NULL OR ("age_band" = 'child' AND "age" BETWEEN 1 AND 17)),
    CONSTRAINT "guests_removed_when_taken_off" CHECK (("status" = 'removed') = ("deleted_at" IS NOT NULL))
);

CREATE TABLE "guest_function_attendance" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "guest_id" UUID NOT NULL,
    "function_id" UUID NOT NULL,
    "is_invited" BOOLEAN NOT NULL DEFAULT true,
    "status" "attendance_status" NOT NULL DEFAULT 'no_response',
    "responded_at" TIMESTAMPTZ(6),
    "response_source" "attendance_source",
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "guest_function_attendance_pkey" PRIMARY KEY ("id"),
    -- An answer has its day and where it came from; no answer has neither.
    CONSTRAINT "guest_function_attendance_answer_whole" CHECK (
        ("status" = 'no_response') = ("responded_at" IS NULL)
        AND ("responded_at" IS NULL) = ("response_source" IS NULL)
    )
);

CREATE TABLE "wedding_guest_settings" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "reply_by" DATE,
    "rsvp_phone" VARCHAR(32),
    "rsvp_hours" VARCHAR(255),
    "asks_travel" BOOLEAN NOT NULL DEFAULT false,
    "asks_rooms" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "wedding_guest_settings_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "family_groups_project_id_side_tier_idx" ON "family_groups"("project_id", "side", "tier");
CREATE INDEX "family_groups_invited_by_contact_id_idx" ON "family_groups"("invited_by_contact_id");
CREATE INDEX "family_groups_deleted_at_idx" ON "family_groups"("deleted_at");
CREATE UNIQUE INDEX "family_groups_id_project_id_key" ON "family_groups"("id", "project_id");
CREATE INDEX "guests_project_id_status_idx" ON "guests"("project_id", "status");
CREATE INDEX "guests_family_group_id_project_id_idx" ON "guests"("family_group_id", "project_id");
CREATE INDEX "guests_deleted_at_idx" ON "guests"("deleted_at");
CREATE UNIQUE INDEX "guests_id_project_id_key" ON "guests"("id", "project_id");
-- One main contact for each household.
CREATE UNIQUE INDEX "guests_one_main_contact" ON "guests"("family_group_id") WHERE "is_group_primary" AND "deleted_at" IS NULL;
-- The list's own order, page after page.
CREATE INDEX "guests_standing_by_name" ON "guests"("project_id", "first_name", "last_name", "id") WHERE "deleted_at" IS NULL;
CREATE INDEX "guest_function_attendance_guest_id_project_id_idx" ON "guest_function_attendance"("guest_id", "project_id");
CREATE INDEX "guest_function_attendance_function_id_project_id_status_idx" ON "guest_function_attendance"("function_id", "project_id", "status");
CREATE INDEX "guest_function_attendance_deleted_at_idx" ON "guest_function_attendance"("deleted_at");
CREATE UNIQUE INDEX "guest_function_attendance_guest_id_function_id_key" ON "guest_function_attendance"("guest_id", "function_id");
CREATE UNIQUE INDEX "wedding_guest_settings_project_id_key" ON "wedding_guest_settings"("project_id");
CREATE INDEX "wedding_guest_settings_deleted_at_idx" ON "wedding_guest_settings"("deleted_at");

ALTER TABLE "family_groups" ADD CONSTRAINT "family_groups_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "family_groups" ADD CONSTRAINT "family_groups_invited_by_contact_id_fkey" FOREIGN KEY ("invited_by_contact_id") REFERENCES "account_contacts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guests" ADD CONSTRAINT "guests_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guests" ADD CONSTRAINT "guests_family_group_id_project_id_fkey" FOREIGN KEY ("family_group_id", "project_id") REFERENCES "family_groups"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_function_attendance" ADD CONSTRAINT "guest_function_attendance_guest_id_project_id_fkey" FOREIGN KEY ("guest_id", "project_id") REFERENCES "guests"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_function_attendance" ADD CONSTRAINT "guest_function_attendance_function_id_project_id_fkey" FOREIGN KEY ("function_id", "project_id") REFERENCES "functions"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_guest_settings" ADD CONSTRAINT "wedding_guest_settings_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "wedding_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
