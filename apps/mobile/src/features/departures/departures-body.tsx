import { useState } from "react";

import type { RoomOnBoard, WeddingDepartures } from "@ampm/core";
import { Button, EmptyState, Stack, Text } from "@ampm/ui";

import { PageFigures } from "@/components/page-figures";
import { RoomCheckInSheet } from "@/features/rooming/room-check-in-sheet";
import { DayPick } from "@/features/travel/day-pick";

import { behindWords, dayFigures, notBefore } from "./departures.format";
import { LeavingList } from "./leaving-list";
import { LeavingSheet } from "./leaving-sheet";
import type { DeparturesPage } from "./use-departures-page";

interface PartProps {
  readonly page: DeparturesPage;
}

/** Takes the reader to those who were to go on a day before and are still here. */
function Behind({ page: { behind, setDay } }: PartProps) {
  if (!behind) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="alert-circle"
      className="self-start"
      onPress={() => setDay(behind.date)}
      testID="departures-behind"
    >
      {behindWords(behind)}
    </Button>
  );
}

/** Which sheet is open, and on whom or which room. */
type OpenSheet =
  | { readonly sheet: "home"; readonly key: string }
  | { readonly sheet: "check-in"; readonly room: RoomOnBoard };

const NobodyYet = () => (
  <EmptyState
    icon="plane"
    title="Nobody is known to go home yet"
    description="Everybody shows here on the day they leave, once they have a room or their journey home is written down."
    testID="departures-none"
  />
);

/**
 * The departures of a wedding once they are read, with every sheet over them.
 *
 *   <DeparturesBody page={page} departures={departures} />
 */
export function DeparturesBody({
  page,
  departures,
}: PartProps & { readonly departures: WeddingDepartures }) {
  const [open, setOpen] = useState<OpenSheet | null>(null);
  const { id: projectId, days, date, setDay, leaving, canMark, today, now } = page;
  if (date === undefined) return <NobodyYet />;
  const close = (): void => setOpen(null);
  const key = open?.sheet === "home" ? open.key : null;
  return (
    <Stack gap={5}>
      <DayPick {...{ days, date }} onDay={setDay} testID="departures-days" />
      <Behind page={page} />
      {departures.from > today ? (
        <Text className="text-md">{notBefore(departures.from)}</Text>
      ) : null}
      <PageFigures figures={dayFigures(leaving)} testID="departures-bar" />
      <LeavingList
        key={date}
        {...{ projectId, date, leaving, canMark, today, now }}
        onOpen={(pressed) => setOpen({ sheet: "home", key: pressed })}
      />
      <LeavingSheet
        {...{ projectId, canMark }}
        leaving={leaving.find((each) => each.key === key) ?? null}
        onClose={close}
        onCheckIn={(room) => setOpen({ sheet: "check-in", room })}
      />
      <RoomCheckInSheet
        projectId={projectId}
        room={open?.sheet === "check-in" ? open.room : null}
        onClose={close}
      />
    </Stack>
  );
}
