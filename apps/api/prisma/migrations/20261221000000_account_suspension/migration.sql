-- A client account's suspension by SA or FA (W3 slice 3b, D-215): when, why, and the status to return
-- to when it is lifted. Expand only: three nullable columns, cleared when the suspension is lifted.
ALTER TABLE "client_accounts" ADD COLUMN     "status_before_suspension" "ClientAccountStatus",
ADD COLUMN     "suspend_reason" VARCHAR(255),
ADD COLUMN     "suspended_at" TIMESTAMPTZ(6);
