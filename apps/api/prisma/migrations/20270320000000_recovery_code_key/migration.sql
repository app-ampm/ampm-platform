-- Which encryption key a recovery code is hashed with (D-480). Every code so far was made with the first.

SET lock_timeout = '5s';

ALTER TABLE "user_recovery_codes" ADD COLUMN IF NOT EXISTS "key_number" SMALLINT NOT NULL DEFAULT 1;
