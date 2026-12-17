-- The "Your wedding" step (Q2, D-218): the client's tentative dates and contact preference on the
-- account, and when the client last confirmed their wedding details (a portal purchase needs it).
ALTER TABLE "client_accounts"
  ADD COLUMN "tentative_date_from" DATE,
  ADD COLUMN "tentative_date_to" DATE,
  ADD COLUMN "contact_preference" "ContactPreference",
  ADD COLUMN "wedding_details_at" TIMESTAMPTZ(6);
