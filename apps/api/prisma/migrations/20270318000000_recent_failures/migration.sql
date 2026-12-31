-- The metrics count the job runs and the webhook events that failed in the last quarter of an hour (D-472), twice a minute.
-- Failures alone, which are few however long the tables grow.

SET lock_timeout = '5s';

CREATE INDEX IF NOT EXISTS "job_runs_failed" ON "job_runs"("finished_at") WHERE "status" = 'failed';
CREATE INDEX IF NOT EXISTS "webhook_events_failed" ON "webhook_events"("processed_at") WHERE "status" = 'failed';
