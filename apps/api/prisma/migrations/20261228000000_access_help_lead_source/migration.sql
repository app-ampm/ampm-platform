-- AUTH-04 access help files a lead under its own source (W6 slice 6a, D-230). Reference data that the
-- sign-in screens need on every box, production included, where no seed runs (D-141): inserted here and
-- upserted by seed-reference.ts, so a box that already has the row keeps it.
INSERT INTO "lead_sources" ("id", "source_key", "name", "is_active", "created_at", "updated_at")
VALUES (gen_random_uuid(), 'access_help', 'Access help', true, now(), now())
ON CONFLICT ("source_key") DO NOTHING;
