-- D-245: the phones each person turned push notifications on for, and the pushes whose receipt from Expo
-- is still to be read.
CREATE TYPE "PushPlatform" AS ENUM ('ios', 'android');

CREATE TABLE "push_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "session_id" UUID,
    "token" VARCHAR(255) NOT NULL,
    "platform" "PushPlatform" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "registered_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "push_tokens_token_key" ON "push_tokens"("token");
CREATE INDEX "push_tokens_user_id_idx" ON "push_tokens"("user_id");
CREATE INDEX "push_tokens_session_id_idx" ON "push_tokens"("session_id");

ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "push_tickets" (
    "id" UUID NOT NULL,
    "ticket_ref" VARCHAR(255) NOT NULL,
    "push_token_id" UUID NOT NULL,
    "sent_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_tickets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "push_tickets_ticket_ref_key" ON "push_tickets"("ticket_ref");
CREATE INDEX "push_tickets_sent_at_idx" ON "push_tickets"("sent_at");
CREATE INDEX "push_tickets_push_token_id_idx" ON "push_tickets"("push_token_id");

ALTER TABLE "push_tickets" ADD CONSTRAINT "push_tickets_push_token_id_fkey" FOREIGN KEY ("push_token_id") REFERENCES "push_tokens"("id") ON DELETE CASCADE ON UPDATE CASCADE;
