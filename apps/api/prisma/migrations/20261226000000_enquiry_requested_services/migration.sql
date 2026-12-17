-- W5 slice 5c (CP-07 step 3): the hotel-assistance services a client asked for, as service keys. CLIENT.
-- Kept on the enquiry rather than its first event so a draft holds them before anything is submitted.
ALTER TABLE "hotel_enquiries" ADD COLUMN "requested_services" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
