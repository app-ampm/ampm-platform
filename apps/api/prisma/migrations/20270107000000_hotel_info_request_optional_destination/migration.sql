-- A new hotel's destination is optional when AMPM invites it (D-281): a new-hotel request must name the
-- proposed hotel, and its destination is kept only when staff choose one. Without one, the reviewer
-- chooses or adds it at the merge, from the city the hotel gives in the form; the merge already refuses
-- to add a hotel with no destination (`no_destination`), so no hotel is ever created without one.
-- Expand only: one CHECK widened, no row changed. The new CHECK holds every row the old one did, so the
-- API still deployed (which always writes a destination) keeps writing rows it allows; the API that writes
-- a request with no destination goes out after this file has run. A rollback to that API keeps this CHECK:
-- it reads a request with no destination as it reads an existing hotel's (the column is nullable there).
-- Locks, while the previous API still serves: Prisma 7 applies this file one statement at a time, each
-- committing on its own, and the SET below holds for every statement after it, so no statement waits more
-- than 5 seconds for its locks. The new CHECK is added before the old one is dropped, so the table is
-- never without one; the ADD reads the small requests table once to check it, and each statement holds
-- the table for an instant. Postgres CHECK constraints are not expressible in schema.prisma, hence raw SQL
-- (as in 20261203000000_hotel_info_request_optional_website).

SET lock_timeout = '5s';

ALTER TABLE "hotel_info_requests"
  ADD CONSTRAINT "hotel_info_requests_new_has_name"
  CHECK ("target" <> 'new' OR "proposed_name" IS NOT NULL);

ALTER TABLE "hotel_info_requests"
  DROP CONSTRAINT "hotel_info_requests_new_has_name_and_destination";
