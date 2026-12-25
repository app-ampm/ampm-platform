-- Who of the team has each call for help (phase 3 slice 2e, module J, data-model §12, D-370). The table is empty until
-- AMPM switches the guest list on (`feature.flags.guests`).

SET lock_timeout = '5s';

ALTER TABLE "guest_support_requests" ADD COLUMN "assigned_user_id" UUID;
CREATE INDEX "guest_support_requests_assigned_user_id_status_idx" ON "guest_support_requests"("assigned_user_id", "status");
ALTER TABLE "guest_support_requests" ADD CONSTRAINT "guest_support_requests_assigned_user_id_fkey" FOREIGN KEY ("assigned_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
