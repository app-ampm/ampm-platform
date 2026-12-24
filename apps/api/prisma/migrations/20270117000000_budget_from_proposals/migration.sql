-- A line of a wedding's budget made from a hotel's proposal the family accepted (phase 2 slice 3b, D-323). Its
-- approved amount rests on that acceptance until the family is asked about another one, so the CHECK that ties
-- an approved amount to an approval allows the proposal in its place. Expand only: no line has one yet.

SET lock_timeout = '5s';

ALTER TABLE "budget_lines" ADD COLUMN "hotel_proposal_id" UUID;

CREATE UNIQUE INDEX "budget_lines_hotel_proposal_id_key" ON "budget_lines"("hotel_proposal_id");

ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_hotel_proposal_id_fkey" FOREIGN KEY ("hotel_proposal_id") REFERENCES "hotel_proposals"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "budget_lines" DROP CONSTRAINT "budget_lines_approved_by_an_approval";
ALTER TABLE "budget_lines" ADD CONSTRAINT "budget_lines_approved_by_the_family" CHECK (
    ("approved_amount" IS NOT NULL) = ("approval_id" IS NOT NULL OR "hotel_proposal_id" IS NOT NULL)
);
