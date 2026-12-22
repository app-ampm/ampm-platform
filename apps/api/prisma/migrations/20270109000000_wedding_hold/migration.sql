-- A wedding put on hold (phase 2 slice 1c, D-307): the status it goes back to when it resumes, and what its
-- family is told, which is apart from the team's own reason (`on_hold_reason`, already there and INTERNAL).
-- Expand only: two empty columns on a table with no wedding on hold, since no route has set that status and
-- the workspace is switched off wherever this has been deployed. An API from before this migration reads and
-- writes neither column.
-- The CHECK keeps the four together: a wedding is on hold exactly while it holds a reason and a status to go
-- back to, which is never another hold nor a closed wedding, and the family's message goes with the hold. A
-- CHECK is not expressible in schema.prisma, hence raw SQL.

SET lock_timeout = '5s';

ALTER TABLE "wedding_projects"
    ADD COLUMN "status_before_hold" "wedding_project_status",
    ADD COLUMN "on_hold_client_message" TEXT;

ALTER TABLE "wedding_projects"
    ADD CONSTRAINT "wedding_projects_hold_complete" CHECK (
        CASE WHEN "status" = 'on_hold'
            THEN "on_hold_reason" IS NOT NULL
                AND "status_before_hold" IS NOT NULL
                AND "status_before_hold" NOT IN ('on_hold', 'closed')
            ELSE "on_hold_reason" IS NULL
                AND "status_before_hold" IS NULL
                AND "on_hold_client_message" IS NULL
        END
    );
