-- A link to a wedding's photos that the team takes away is kept, as every record of a wedding is (D-428, D-434). Expand
-- only: one nullable column.

SET lock_timeout = '5s';

-- AlterTable
ALTER TABLE "wedding_galleries" ADD COLUMN     "deleted_at" TIMESTAMPTZ(6);

