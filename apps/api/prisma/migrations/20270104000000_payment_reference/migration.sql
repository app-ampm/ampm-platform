-- D-262: the bank's reference on a payment recorded by hand, so Finance can match it to the statement. Null
-- for gateway payments and for payments recorded before this column, whose reference was never stored.
ALTER TABLE "payments" ADD COLUMN "reference" VARCHAR(255);
