-- What a household answered, each time it did, as it was told (phase 3 slice 1c, module J, data-model §12, D-359).
-- Expand only: one new table, empty until AMPM switches the guest list on (`feature.flags.guests`).

SET lock_timeout = '5s';

CREATE TYPE "reply_channel" AS ENUM ('web', 'phone', 'whatsapp', 'email', 'in_person');

CREATE TABLE "rsvp_responses" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "family_group_id" UUID NOT NULL,
    "channel" "reply_channel" NOT NULL,
    "captured_by_user_id" UUID,
    "submitted_at" TIMESTAMPTZ(6) NOT NULL,
    "payload_json" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    "updated_by" UUID,
    "deleted_at" TIMESTAMPTZ(6),

    CONSTRAINT "rsvp_responses_pkey" PRIMARY KEY ("id"),
    -- One from a guest's link was written down by nobody, and every other by somebody of the team.
    CONSTRAINT "rsvp_responses_written_down_by" CHECK (("channel" = 'web') = ("captured_by_user_id" IS NULL))
);

CREATE INDEX "rsvp_responses_family_group_id_project_id_submitted_at_idx" ON "rsvp_responses"("family_group_id", "project_id", "submitted_at");
CREATE INDEX "rsvp_responses_captured_by_user_id_idx" ON "rsvp_responses"("captured_by_user_id");
CREATE INDEX "rsvp_responses_deleted_at_idx" ON "rsvp_responses"("deleted_at");

ALTER TABLE "rsvp_responses" ADD CONSTRAINT "rsvp_responses_family_group_id_project_id_fkey" FOREIGN KEY ("family_group_id", "project_id") REFERENCES "family_groups"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "rsvp_responses" ADD CONSTRAINT "rsvp_responses_captured_by_user_id_fkey" FOREIGN KEY ("captured_by_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
