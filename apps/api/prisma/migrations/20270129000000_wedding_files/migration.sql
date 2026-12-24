-- The files of a wedding and its programme as a file (CP-38, TW-44; slice 5d, D-339).
--
-- Expand only: three kinds of document, no row and no column changes. A list of guests, a picture the family
-- likes, and the days of a wedding for a phone's calendar. A file kept with a wedding itself is a `documents`
-- row whose owner is the wedding under the name `wedding_file`, shared with the family by its `visibility`,
-- so it needs no table of its own.
--
-- Locks: ADD VALUE takes only the enum type's own lock, which no read or write of a row takes, and it commits
-- before any row uses the values.
--
-- Rollback: an enum value cannot be dropped in place. Leave the three where they are: nothing older reads them.

ALTER TYPE "DocumentType" ADD VALUE 'guest_list';
ALTER TYPE "DocumentType" ADD VALUE 'reference';
ALTER TYPE "DocumentType" ADD VALUE 'calendar';
