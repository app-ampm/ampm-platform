-- D-265: when the client was reminded of a visit or of a booking step falling due, so each reminder is sent
-- once. Null until it is sent, and again when the day moves.
ALTER TABLE "site_visits" ADD COLUMN "client_reminded_at" TIMESTAMPTZ(6);
ALTER TABLE "booking_milestones" ADD COLUMN "client_reminded_at" TIMESTAMPTZ(6);
