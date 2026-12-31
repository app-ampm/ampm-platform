-- When a colleague put their welcome away (D-476). Whoever has signed in before knows their way: the welcome is for
-- those who come after.

SET lock_timeout = '5s';

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "welcomed_at" TIMESTAMPTZ(6);

UPDATE "users" SET "welcomed_at" = now()
WHERE "user_type" = 'staff' AND "last_login_at" IS NOT NULL AND "welcomed_at" IS NULL;
