-- The Super Admin's contributor-privacy tool (Slice 14c, D-201; plan decision 20). Masking a contributor
-- clears their name, designation and mobile to empty text and removes them from the request (ending their
-- sessions), recording when and by whom. Expand only: two nullable columns, and the phone CHECK widened to
-- admit a masked row's empty mobile.

ALTER TABLE "hotel_info_request_people"
  ADD COLUMN "masked_at" TIMESTAMPTZ(6),
  ADD COLUMN "masked_by" UUID;

CREATE INDEX "hotel_info_request_people_masked_by_idx" ON "hotel_info_request_people"("masked_by");

-- Phones in E.164 (a plus, then 8 to 15 digits, the first not a zero), or empty once masked.
ALTER TABLE "hotel_info_request_people" DROP CONSTRAINT "hotel_info_request_people_phone_e164";
ALTER TABLE "hotel_info_request_people"
  ADD CONSTRAINT "hotel_info_request_people_phone_e164"
  CHECK ("phone" ~ '^\+[1-9][0-9]{7,14}$' OR ("masked_at" IS NOT NULL AND "phone" = ''));

-- A masked person holds nothing and is out of the request: removed, so the live-phone unique index
-- (removed_at IS NULL) no longer counts them, and with a staff member named as the one who masked them.
ALTER TABLE "hotel_info_request_people"
  ADD CONSTRAINT "hotel_info_request_people_masked_cleared"
  CHECK ("masked_at" IS NULL
    OR ("full_name" = '' AND "designation" = '' AND "phone" = '' AND "removed_at" IS NOT NULL
      AND "masked_by" IS NOT NULL));
