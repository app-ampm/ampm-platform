-- The worker looks every minute for messages that still wait although their turn has gone by (D-452). Only a handful wait
-- at any moment, so the index holds those alone and stays small however many messages were ever sent. Expand only.

SET lock_timeout = '5s';

CREATE INDEX "notifications_waiting" ON "notifications"("created_at") WHERE "status" = 'queued';
