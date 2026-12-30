-- A change from a phone has the time it was done at, or the time AMPM heard of it where the phone's own can't be; and
-- its words go once somebody has looked at it (D-448).
-- Expand only: one check asks for less than it did.

SET lock_timeout = '5s';

-- What was sent is kept while somebody still has to look at it, and never of one that was taken.
ALTER TABLE "phone_changes"
    DROP CONSTRAINT "phone_changes_request",
    ADD CONSTRAINT "phone_changes_request" CHECK (
        CASE WHEN "outcome" = 'applied'
            THEN "request" IS NULL
            ELSE "request" IS NOT NULL OR "looked_at" IS NOT NULL
        END
    );

-- Those somebody has looked at already.
UPDATE "phone_changes" SET "request" = NULL WHERE "looked_at" IS NOT NULL;

UPDATE "phone_changes"
SET "happened_at" = "created_at",
    "request" = CASE WHEN "request" IS NULL
        THEN NULL
        ELSE jsonb_set(
            "request",
            '{happenedAt}',
            to_jsonb(to_char("created_at" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
        )
    END
WHERE "happened_at" > "created_at" + INTERVAL '5 minutes'
   OR "happened_at" < "created_at" - INTERVAL '366 days';
