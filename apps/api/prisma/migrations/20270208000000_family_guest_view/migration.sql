-- What the family sees of its own guests (CP-31, CP-33, D-377): nothing until AMPM shows it, wedding by wedding.
ALTER TABLE "wedding_guest_settings"
    ADD COLUMN "shown_to_family_at" TIMESTAMPTZ(6);
