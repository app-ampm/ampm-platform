import { useState } from "react";

import type { HotelInfoRequestFullView } from "@ampm/core";

import { ReissueSheet } from "./reissue-sheet";
import { RemoveContributorConfirm, type RemovableContributor } from "./remove-contributor-confirm";

/** Somebody just removed, and which of the form's links they have. */
interface Removed {
  readonly name: string;
  readonly link: number;
}

/** Who is being removed, who just was, and whether a new link is being made, for the page that lists the people. */
export interface ReviewPeopleState {
  readonly removing: RemovableContributor | null;
  readonly setRemoving: (contributor: RemovableContributor | null) => void;
  readonly removed: Removed | null;
  readonly setRemoved: (removed: Removed) => void;
  readonly isReissuing: boolean;
  readonly setReissuing: (isReissuing: boolean) => void;
}

/**
 * The state of the people's part of the review, held above the page's columns.
 *
 *   const people = useReviewPeople();
 */
export function useReviewPeople(): ReviewPeopleState {
  const [removing, setRemoving] = useState<RemovableContributor | null>(null);
  const [removed, setRemoved] = useState<Removed | null>(null);
  const [isReissuing, setReissuing] = useState(false);
  return { removing, setRemoving, removed, setRemoved, isReissuing, setReissuing };
}

export interface ReviewPeopleSheetsProps {
  readonly request: HotelInfoRequestFullView;
  readonly people: ReviewPeopleState;
}

/**
 * The people's sheets, drawn once outside the page's columns: a new link shows only once, so turning a tablet on its
 * side must never close the sheet that holds it.
 *
 *   <ReviewPeopleSheets request={request} people={people} />
 */
export function ReviewPeopleSheets({ request, people }: ReviewPeopleSheetsProps) {
  const { removing, setRemoving, setRemoved, isReissuing, setReissuing } = people;
  return (
    <>
      <ReissueSheet open={isReissuing} request={request} onClose={() => setReissuing(false)} />
      <RemoveContributorConfirm
        open={removing !== null}
        requestId={request.id}
        contributor={removing}
        onClose={() => setRemoving(null)}
        onRemoved={({ fullName }) => {
          setRemoving(null);
          setRemoved({ name: fullName, link: request.tokenGeneration });
        }}
      />
    </>
  );
}
