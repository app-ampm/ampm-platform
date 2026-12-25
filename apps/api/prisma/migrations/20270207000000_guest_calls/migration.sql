-- Reminding the guests who have not answered, and calling them (phase 3 slice 3c, module J, data-model §12, D-375).
-- Expand only: one new table and three nullable columns, all empty until AMPM switches the guest list on
-- (`feature.flags.guests`). Nothing is sent by itself before the team chooses a reminder for a wedding.

SET lock_timeout = '5s';

CREATE TYPE "guest_call_outcome" AS ENUM ('answered', 'no_answer', 'call_back', 'wrong_number');

ALTER TABLE "wedding_guest_settings"
    ADD COLUMN "reminder_invitation_id" UUID,
    ADD COLUMN "reminder_hindi_invitation_id" UUID,
    ADD COLUMN "reminder_others_read" "guest_side",
    ADD CONSTRAINT "wedding_guest_settings_reminders" CHECK ("reminder_invitation_id" IS NOT NULL OR "reminder_hindi_invitation_id" IS NULL),
    ADD CONSTRAINT "wedding_guest_settings_others_read" CHECK ("reminder_others_read" IS NULL OR "reminder_others_read" IN ('bride', 'groom'));

CREATE TABLE "guest_calls" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "family_group_id" UUID NOT NULL,
    "outcome" "guest_call_outcome" NOT NULL,
    "note" TEXT,
    "call_again_on" DATE,
    "called_at" TIMESTAMPTZ(6) NOT NULL,
    "called_by" UUID NOT NULL,
    "rsvp_response_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "guest_calls_pkey" PRIMARY KEY ("id"),
    -- A day whenever they asked for one, and none for a wrong number.
    CONSTRAINT "guest_calls_again" CHECK (("outcome" <> 'call_back' OR "call_again_on" IS NOT NULL) AND ("outcome" <> 'wrong_number' OR "call_again_on" IS NULL)),
    -- Only somebody who answered said who comes.
    CONSTRAINT "guest_calls_reply" CHECK ("rsvp_response_id" IS NULL OR "outcome" = 'answered')
);

CREATE INDEX "guest_calls_family_group_id_project_id_called_at_idx" ON "guest_calls"("family_group_id", "project_id", "called_at");
CREATE INDEX "guest_calls_called_by_idx" ON "guest_calls"("called_by");
CREATE INDEX "guest_calls_deleted_at_idx" ON "guest_calls"("deleted_at");
CREATE UNIQUE INDEX "guest_calls_rsvp_response_id_key" ON "guest_calls"("rsvp_response_id");
CREATE INDEX "wedding_guest_settings_reminder_invitation_id_idx" ON "wedding_guest_settings"("reminder_invitation_id");
CREATE INDEX "wedding_guest_settings_reminder_hindi_invitation_id_idx" ON "wedding_guest_settings"("reminder_hindi_invitation_id");

ALTER TABLE "guest_calls" ADD CONSTRAINT "guest_calls_family_group_id_project_id_fkey" FOREIGN KEY ("family_group_id", "project_id") REFERENCES "family_groups"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_calls" ADD CONSTRAINT "guest_calls_called_by_fkey" FOREIGN KEY ("called_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "guest_calls" ADD CONSTRAINT "guest_calls_rsvp_response_id_fkey" FOREIGN KEY ("rsvp_response_id") REFERENCES "rsvp_responses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_guest_settings" ADD CONSTRAINT "wedding_guest_settings_reminder_invitation_id_fkey" FOREIGN KEY ("reminder_invitation_id") REFERENCES "invitations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wedding_guest_settings" ADD CONSTRAINT "wedding_guest_settings_reminder_hindi_invitation_id_fkey" FOREIGN KEY ("reminder_hindi_invitation_id") REFERENCES "invitations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
