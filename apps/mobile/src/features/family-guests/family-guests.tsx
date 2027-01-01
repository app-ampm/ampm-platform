import { hasOwnWedding, useMe } from "@ampm/api-client";
import type { ClientGuestNumbers } from "@ampm/core";
import { Skeleton, Stack, useLayoutAt } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { NothingShared } from "@/features/own-weddings/nothing-shared";
import { OwnWeddingError } from "@/features/own-weddings/own-wedding-error";

import { SomethingToChange } from "./ask-rsvp-team";
import { FamilyRooms } from "./family-rooms";
import { FamilyTravel } from "./family-travel";
import { FunctionBars } from "./function-bars";
import { HouseholdsCard } from "./households-card";
import { RepliesPanel } from "./replies-panel";
import { useShownGuests } from "./use-shown-guests";

function GuestsLoading() {
  return (
    <Stack
      gap={9}
      testID="guests-loading"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading your guests"
    >
      <Skeleton className="h-32 w-full rounded-md" />
      <Skeleton className="h-64 w-full rounded-md" />
    </Stack>
  );
}

interface ShownProps {
  readonly projectId: string;
  readonly numbers: ClientGuestNumbers;
}

/** A sample wedding has numbers, and nobody of its own to list, to fetch or to ask (permission-matrix §6). */
const SampleGuests = ({ projectId, numbers }: ShownProps) => (
  <PageColumns
    isSideFirst
    main={<FunctionBars functions={numbers.functions} />}
    side={
      <>
        <RepliesPanel numbers={numbers} />
        <SomethingToChange projectId={projectId} />
      </>
    }
    testID="family-guests"
  />
);

/**
 * Their own: the numbers at the left and the households beside them. On a phone the days and the rooms, which are there
 * to look at, come after the households and the way to have one changed (AmGuestList).
 */
function OwnGuests({ projectId, numbers }: ShownProps) {
  const isDesk = useLayoutAt("lg");
  const stay = (
    <>
      <FamilyTravel projectId={projectId} />
      <FamilyRooms projectId={projectId} />
    </>
  );
  return (
    <PageColumns
      ratio={1.13}
      main={
        <>
          <RepliesPanel numbers={numbers} />
          <FunctionBars functions={numbers.functions} />
          {isDesk ? stay : null}
        </>
      }
      side={
        <>
          <HouseholdsCard projectId={projectId} />
          <SomethingToChange projectId={projectId} />
        </>
      }
      foot={isDesk ? null : stay}
      testID="family-guests"
    />
  );
}

/**
 * Who comes to the family's wedding (CP-31, CP-33, AGuestList, D-377): how many, to which function, what each household
 * said, on which day they come, and how many rooms are given out. Only to read, and there once AMPM shows it.
 *
 *   <FamilyGuests projectId={wedding.id} />
 */
export function FamilyGuests({ projectId }: { readonly projectId: string }) {
  const { numbers, isShown, isNotYet, error, refetch } = useShownGuests(projectId);
  const Guests = hasOwnWedding(useMe().data) ? OwnGuests : SampleGuests;
  if (numbers && isShown) return <Guests projectId={projectId} numbers={numbers} />;
  if (error) return <OwnWeddingError error={error} onRetry={refetch} />;
  if (!isNotYet) return <GuestsLoading />;
  return (
    <NothingShared
      projectId={projectId}
      what="guest numbers"
      title="Your guests show here once we share them"
      description="We invite every household and count who comes. Then you see it here, function by function."
      testID="family-guests-empty"
    />
  );
}
