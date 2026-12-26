import { useState } from "react";

import type { RoomOnBoard, WeddingTravel } from "@ampm/core";
import { Button, EmptyState, SectionError, Stack } from "@ampm/ui";

import { PartGate } from "@/components/part-gate";
import { Halves } from "@/features/guests/halves";
import { RoomCheckInSheet } from "@/features/rooming/room-check-in-sheet";
import { DayPick } from "@/features/travel/day-pick";
import { LateSheet } from "@/features/travel/late-sheet";
import { tripWith } from "@/features/travel/travel-days";

import { ArrivalSheet } from "./arrival-sheet";
import { ArrivalsByCar } from "./arrivals-by-car";
import { ArrivalsList } from "./arrivals-list";
import { behindWords } from "./arrivals.format";
import type { ArrivalsPage } from "./use-arrivals-page";

interface PartProps {
  readonly page: ArrivalsPage;
}

/** Takes the reader to those of the day before whom nobody marked. */
function Behind({ page: { behind, setDay } }: PartProps) {
  const [first] = behind;
  if (!first) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="clock"
      className="self-start"
      onPress={() => setDay(first.date)}
      testID="arrivals-behind"
    >
      {behindWords(first.date, behind)}
    </Button>
  );
}

interface DayProps extends PartProps {
  readonly date: string;
  readonly onOpen: (journeyId: string) => void;
}

/** The households over the width of a desk beside the cars that meet them; a phone shows one of the two. */
function Day({ page, date, onOpen }: DayProps) {
  const { id: projectId, arriving, canMark, today, now, cars, readsCars } = page;
  const list = (
    <ArrivalsList key={date} {...{ projectId, date, arriving, canMark, today, now, onOpen }} />
  );
  if (!readsCars) return list;
  const byCar = (
    <PartGate title="The cars" query={cars} testID="arrivals-cars">
      {(read) => <ArrivalsByCar {...{ date, arriving, onOpen }} cars={read} />}
    </PartGate>
  );
  return (
    <Halves
      halves={[
        { value: "time", label: "By time", ratio: 2, content: list },
        { value: "car", label: "By car", ratio: 1, content: byCar },
      ]}
      testID="arrivals-half"
    />
  );
}

/** Which sheet is open, and on whose journey or which room. */
type OpenSheet =
  | { readonly sheet: "home" | "late"; readonly journeyId: string }
  | { readonly sheet: "check-in"; readonly room: RoomOnBoard };

function Sheets(
  props: PartProps & {
    readonly travel: WeddingTravel;
    readonly open: OpenSheet | null;
    readonly onOpen: (open: OpenSheet | null) => void;
  },
) {
  const { page, travel, open, onOpen } = props;
  const { id: projectId, arriving, canMark, today } = page;
  const idOf = (sheet: "home" | "late") => (open?.sheet === sheet ? open.journeyId : null);
  const lateId = idOf("late");
  const close = (): void => onOpen(null);
  return (
    <>
      <ArrivalSheet
        {...{ projectId, canMark, today }}
        arriving={arriving.find(({ journey }) => journey.id === idOf("home")) ?? null}
        onClose={close}
        onLate={(journeyId) => onOpen({ sheet: "late", journeyId })}
        onCheckIn={(room) => onOpen({ sheet: "check-in", room })}
      />
      <RoomCheckInSheet
        projectId={projectId}
        room={open?.sheet === "check-in" ? open.room : null}
        onClose={close}
      />
      <LateSheet
        projectId={projectId}
        trip={lateId === null ? null : tripWith(travel.journeys, lateId)}
        onClose={close}
      />
    </>
  );
}

/**
 * The arrivals of a wedding once they are read, with every sheet over them.
 *
 *   <ArrivalsBody page={page} travel={travel} />
 */
export function ArrivalsBody({ page, travel }: PartProps & { readonly travel: WeddingTravel }) {
  const [open, setOpen] = useState<OpenSheet | null>(null);
  const { days, date, setDay, homes } = page;
  if (date === undefined) {
    return (
      <EmptyState
        icon="plane"
        title="Nobody has said how they come yet"
        description="Everybody shows here on the day they come, once their flight, train or drive is written down."
        testID="arrivals-none"
      />
    );
  }
  return (
    <Stack gap={4.5}>
      <DayPick {...{ days, date }} onDay={setDay} testID="arrivals-days" />
      <Behind page={page} />
      {homes.isError && homes.data === undefined ? (
        <SectionError
          title="Rooms and phone numbers"
          error={homes.error}
          onRetry={() => void homes.refetch()}
        />
      ) : null}
      <Day {...{ page, date }} onOpen={(journeyId) => setOpen({ sheet: "home", journeyId })} />
      <Sheets {...{ page, travel, open }} onOpen={setOpen} />
    </Stack>
  );
}
