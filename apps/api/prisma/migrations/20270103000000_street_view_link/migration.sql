-- D-248: the Street View link staff paste per hotel. A link copied from the browser's address bar is longer
-- than 255 characters; widening a varchar rewrites no rows.
ALTER TABLE "hotels" ALTER COLUMN "street_view_ref" TYPE VARCHAR(2048);
