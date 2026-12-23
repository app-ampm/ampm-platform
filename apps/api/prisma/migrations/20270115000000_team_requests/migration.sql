-- The team's side of client requests (phase 2 slice 2e, data-model §11 and §18a, D-321). Expand only: two nullable
-- columns, empty on every row there is, so both keys are checked against nothing.

SET lock_timeout = '5s';

-- Who at AMPM wrote a request down for the family.
ALTER TABLE "client_requests" ADD COLUMN "written_by" UUID;
CREATE INDEX "client_requests_written_by_idx" ON "client_requests"("written_by");
ALTER TABLE "client_requests" ADD CONSTRAINT "client_requests_written_by_fkey" FOREIGN KEY ("written_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The tracked request a client's chat message became: one message each, and one request.
ALTER TABLE "messages" ADD COLUMN "client_request_id" UUID;
CREATE UNIQUE INDEX "messages_client_request_id_key" ON "messages"("client_request_id");
ALTER TABLE "messages" ADD CONSTRAINT "messages_client_request_id_fkey" FOREIGN KEY ("client_request_id") REFERENCES "client_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
-- Only what a client wrote is made one of their requests.
ALTER TABLE "messages" ADD CONSTRAINT "messages_request_from_client" CHECK ("client_request_id" IS NULL OR "sender_type" = 'client');
