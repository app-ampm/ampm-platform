import { useState, type ReactNode } from "react";

import { useWeddingTravel } from "@ampm/api-client";
import { indiaDay, shortDayOfWeek, type WeddingTravel } from "@ampm/core";
import { Columns, EmptyState, Screen, SegmentedControl, Skeleton, Stack } from "@ampm/ui";

import { GuestPartGate } from "@/features/guests/guest-part-gate";
import { GuestPartHeader } from "@/features/guests/guest-part-header";
import { Halves } from "@/features/guests/halves";
import { useGuestWeddings } from "@/features/guests/use-guest-weddings";
import { useShownWedding } from "@/features/guests/use-shown-wedding";

import { DayPanel } from "./day-panel";
import { openingDay, travelDays } from "./travel-days";
import { travelStanding } from "./travel.format";
import { TravelSheets, type TravelSheet } from "./travel-sheets";
import { UntoldPanel } from "./untold-panel";
import { useTravelPermissions, type TravelPermissions } from "./use-travel-permissions";

const NOT_THEIRS = {
  icon: "lock",
  title: "Travel isn’t part of your role",
  description: "The RSVP team and Hospitality write down how the guests come.",
} as const;

interface TravelProps {
  readonly projectId: string;
  readonly travel: WeddingTravel;
  readonly rights: TravelPermissions;
}

interface OpensProps {
  readonly onOpen: (sheet: TravelSheet) => void;
}

/** One day at a time, the one that matters now first. */
function Days({ travel, onOpen }: Pick<TravelProps, "travel"> & OpensProps) {
  const [date, setDate] = useState<string | null>(null);
  const days = travelDays(travel.journeys);
  const day = days.find((each) => each.date === date) ?? openingDay(days, indiaDay(new Date()));
  if (!day) {
    return (
      <EmptyState
        icon="plane"
        title="Nobody has said how they come yet"
        description="Each flight, train and drive shows here on its day, once somebody writes it down."
        testID="travel-none"
      />
    );
  }
  const openTrip = (journeyId: string): void => onOpen({ sheet: "trip", journeyId });
  return (
    <Stack gap={4.5}>
      {days.length > 1 ? (
        <SegmentedControl
          accessibilityLabel="Which day"
          options={days.map((each) => ({ value: each.date, label: shortDayOfWeek(each.date) }))}
          value={day.date}
          onChange={setDate}
          scrollable
          testID="travel-days"
        />
      ) : null}
      <DayPanel day={day} direction="arrival" onOpen={openTrip} />
      <DayPanel day={day} direction="departure" onOpen={openTrip} />
    </Stack>
  );
}

/** The days, beside who has not said yet for whoever may read what guests answered. */
function DaysAndUntold({ projectId, travel, rights, onOpen }: TravelProps & OpensProps) {
  const days = <Days travel={travel} onOpen={onOpen} />;
  if (!rights.canReadWaiting) return days;
  const untold = (
    <UntoldPanel
      projectId={projectId}
      missing={travel.missing}
      onPick={
        rights.canAdd
          ? (household, direction) =>
              onOpen({ sheet: "form", target: { household, direction, journey: null } })
          : undefined
      }
    />
  );
  const waiting = travel.missing?.arrival;
  return (
    <Halves
      halves={[
        { value: "days", label: "By day", ratio: 2, content: days },
        { value: "untold", label: "Haven’t said", badge: waiting, ratio: 1, content: untold },
      ]}
      testID="travel-half"
    />
  );
}

function Travel(props: TravelProps) {
  const { projectId, travel, rights } = props;
  const [open, setOpen] = useState<TravelSheet | null>(null);
  return (
    <>
      <DaysAndUntold {...props} onOpen={setOpen} />
      <TravelSheets
        {...{ projectId, open }}
        journeys={travel.journeys}
        canChange={rights.canChange}
        onOpen={setOpen}
      />
    </>
  );
}

function TravelLoading() {
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start" testID="travel-loading">
      <Skeleton key="days" className="h-80 w-full rounded-3xl" />
      <Skeleton key="untold" className="h-80 w-full rounded-3xl" />
    </Columns>
  );
}

export interface TravelScreenProps {
  /** The wedding the address names; else the page opens on the soonest. */
  readonly weddingId?: string | undefined;
  readonly tabBar?: ReactNode;
}

/**
 * TW-56, how a wedding's guests come and go home (Admin-Travel, D-386): each day's flights, trains and drives with who is
 * on them, and the homes that have not said yet.
 *
 *   <TravelScreen weddingId={wedding} tabBar={<AppTabBar />} />
 */
export function TravelScreen({ weddingId, tabBar }: TravelScreenProps) {
  const { canOpen } = useTravelPermissions(undefined);
  const weddings = useGuestWeddings({ enabled: canOpen });
  const { projectId, choose } = useShownWedding(weddings, weddingId);
  const rights = useTravelPermissions(weddings.items.find(({ id }) => id === projectId));
  const travel = useWeddingTravel(projectId ?? "", { enabled: Boolean(projectId) && canOpen });
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={
        <GuestPartHeader
          title="Travel"
          {...{ weddings, projectId }}
          standing={travel.data && travelStanding(travel.data)}
          onWedding={choose}
        />
      }
    >
      <GuestPartGate
        query={travel}
        {...{ projectId, canOpen }}
        notTheirs={NOT_THEIRS}
        shows="The guests’ travel shows here"
        signIn="Sign in to view the travel"
        loading={<TravelLoading />}
        testID="travel"
      >
        {(read, id) => <Travel key={id} projectId={id} travel={read} rights={rights} />}
      </GuestPartGate>
    </Screen>
  );
}
