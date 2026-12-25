-- The reply a household sends once from its link, and what it asks the RSVP team afterwards (phase 3 slice 2b, module J,
-- data-model §12, D-365). Both tables are empty until AMPM switches the guest list on (`feature.flags.guests`).

SET lock_timeout = '5s';

-- Not used below: a value added here can be used once this migration is done.
ALTER TYPE "guest_help_kind" ADD VALUE 'correction';
ALTER TYPE "guest_help_kind" ADD VALUE 'question';
CREATE TYPE "guest_answer_by" AS ENUM ('whatsapp', 'call', 'email');

ALTER TABLE "rsvp_responses"
    ADD COLUMN "rsvp_token_id" UUID,
    ADD COLUMN "send_id" UUID,
    ADD COLUMN "notice_version" VARCHAR(40),
    -- One from a link has the link, the page's own mark of this sending and the privacy notice shown; no other has.
    ADD CONSTRAINT "rsvp_responses_from_a_link" CHECK (
        (("channel" = 'web') = ("rsvp_token_id" IS NOT NULL))
        AND (("channel" = 'web') = ("send_id" IS NOT NULL))
        AND (("channel" = 'web') = ("notice_version" IS NOT NULL))
    );

-- A household replies once from its link (AC-10.13); what the team writes down after it is another row.
CREATE UNIQUE INDEX "rsvp_responses_one_from_a_link" ON "rsvp_responses"("family_group_id") WHERE "channel" = 'web' AND "deleted_at" IS NULL;
CREATE INDEX "rsvp_responses_rsvp_token_id_project_id_idx" ON "rsvp_responses"("rsvp_token_id", "project_id");
ALTER TABLE "rsvp_responses" ADD CONSTRAINT "rsvp_responses_rsvp_token_id_project_id_fkey" FOREIGN KEY ("rsvp_token_id", "project_id") REFERENCES "rsvp_tokens"("id", "project_id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "guest_support_requests"
    ALTER COLUMN "claimed_name" DROP NOT NULL,
    ALTER COLUMN "claimed_phone" DROP NOT NULL,
    ADD COLUMN "message" TEXT,
    ADD COLUMN "answer_by" "guest_answer_by",
    DROP CONSTRAINT "guest_support_requests_household",
    DROP CONSTRAINT "guest_support_requests_why",
    -- Somebody who is not known yet says who they are; a household that is, what it wants and how to answer it.
    ADD CONSTRAINT "guest_support_requests_who" CHECK (
        (("request_type" IN ('match', 'new_link')) = ("claimed_name" IS NOT NULL))
        AND (("request_type" IN ('match', 'new_link')) = ("claimed_phone" IS NOT NULL))
        AND (("request_type" IN ('match', 'new_link')) = ("message" IS NULL))
        AND (("request_type" IN ('match', 'new_link')) = ("answer_by" IS NULL))
    ),
    ADD CONSTRAINT "guest_support_requests_household" CHECK (
        ("family_group_id" IS NOT NULL) = ("status" = 'resolved' OR "request_type" NOT IN ('match', 'new_link'))
    ),
    ADD CONSTRAINT "guest_support_requests_why" CHECK (
        ("status" <> 'closed' OR "resolution_text" IS NOT NULL) AND ("status" <> 'open' OR "resolution_text" IS NULL)
    );
