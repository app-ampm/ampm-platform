import { View } from "react-native";

import { useMe, useRoster, useRunOfShow } from "@ampm/api-client";
import type { WeddingProjectStaffView, WeddingRunOfShow } from "@ampm/core";
import { EmptyState, SectionError, Skeleton, Stack } from "@ampm/ui";

import { useCheckInPermissions } from "@/features/check-ins/use-check-in-permissions";
import { useIncidentPermissions } from "@/features/incidents/use-incident-permissions";
import { useMinute } from "@/features/inbox/use-minute";
import { MyDuty } from "@/features/roster/my-duty";
import { useRosterPermissions } from "@/features/roster/use-roster-permissions";
import { isGoingOn } from "@/features/run-of-show/live.format";
import { useRunOfShowPermissions } from "@/features/run-of-show/use-run-of-show-permissions";
import { PartHeading } from "@/features/shown-versions/part-heading";
import { useTravelPermissions } from "@/features/travel/use-travel-permissions";

import { DoorPanel } from "./door-panel";
import { ArrivingPanel, type ConsolePartProps } from "./arriving-panel";
import { consoleLine, functionInHand, todaysFunctions } from "./console.format";
import { DutyPanel } from "./duty-panel";
import { IncidentsPanel } from "./incidents-panel";
import { LiveFunction } from "./live-function";
import { NextFunction } from "./next-function";
import { TodaysFunctions } from "./todays-functions";

const TITLE = "On the day";
/** How often the roster and the arrivals are read again while a function goes on (D-421). */
const LIVE_EVERY_MS = 20_000;

export interface DayConsolePageProps {
  readonly wedding: WeddingProjectStaffView;
}

const ConsoleLoading = () => (
  <Stack gap={4.5} testID="console-loading">
    <Skeleton className="h-16 w-3/5 rounded-xl" />
    <Skeleton className="h-96 w-full rounded-3xl" />
  </Stack>
);

/** The reader's own shift, over everything else; nothing where they have none. */
function OwnDuty({ wedding: { id: projectId }, now, refetchInterval }: ConsolePartProps) {
  const userId = useMe().data?.principal.userId;
  const { data } = useRoster(projectId, { refetchInterval });
  if (!data) return null;
  const { functions } = data;
  const shifts = data.shifts.filter(({ person }) => person.id === userId);
  return <MyDuty {...{ projectId, shifts, functions, now }} />;
}

/** What stands beside the evening: only the parts that are the reader's. */
function OtherParts(props: ConsolePartProps & { readonly data: WeddingRunOfShow }) {
  const { data, ...part } = props;
  const { wedding, now } = part;
  const { readsAll } = useRosterPermissions(wedding);
  const incidents = useIncidentPermissions(wedding);
  const travel = useTravelPermissions(wedding);
  const door = useCheckInPermissions(wedding);
  // Once the wedding is closed nobody is due any more.
  const isOver = wedding.status === "closed";
  return (
    <>
      <TodaysFunctions projectId={wedding.id} functions={todaysFunctions(data.functions, now)} />
      {door.canOpen ? <DoorPanel {...part} /> : null}
      {incidents.canOpen ? <IncidentsPanel {...part} /> : null}
      {readsAll && !isOver ? <DutyPanel {...part} /> : null}
      {travel.canOpen && !isOver ? <ArrivingPanel {...part} /> : null}
    </>
  );
}

function Console({ wedding, data }: DayConsolePageProps & { readonly data: WeddingRunOfShow }) {
  const now = useMinute();
  const may = useRunOfShowPermissions(wedding);
  const roster = useRosterPermissions(wedding);
  const { functions } = data;
  const isAnyOn = functions.some(({ function: fn }) => isGoingOn(fn));
  const part = { wedding, now, refetchInterval: isAnyOn ? LIVE_EVERY_MS : undefined };
  const entry = functionInHand(functions, now);
  const others = <OtherParts {...part} data={data} />;
  return (
    <Stack gap={4.5} testID="day-console">
      <PartHeading title={TITLE} standing={consoleLine(functions, now)} />
      {roster.canOpen ? <OwnDuty {...part} /> : null}
      {entry && isGoingOn(entry.function) ? (
        <LiveFunction key={entry.function.id} {...{ wedding, entry, may, now }}>
          {others}
        </LiveFunction>
      ) : (
        <View className="gap-4.5 lg:flex-row lg:items-start">
          {entry ? <NextFunction projectId={wedding.id} entry={entry} now={now} /> : null}
          <Stack gap={4.5} className="lg:flex-1">
            {others}
          </Stack>
        </View>
      )}
    </Stack>
  );
}

function OpenConsole({ wedding }: DayConsolePageProps) {
  const { data, isError, error, refetch } = useRunOfShow(wedding.id);
  if (!data) {
    if (!isError) return <ConsoleLoading />;
    return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  if (data.functions.length === 0) {
    return (
      <EmptyState
        icon="activity"
        title="No functions yet"
        description="Once the wedding has functions, this page is where its day is run from."
        testID="console-none"
      />
    );
  }
  return <Console wedding={wedding} data={data} />;
}

/**
 * TW-76, the console of a wedding's day (Team-Console, D-421): the function that goes on with the moment to see to, what is
 * open, who is on duty and who arrives. It is put together from the wedding's other pages, so it works without a signal
 * wherever they do, and shows each reader the parts that are theirs.
 *
 *   <DayConsolePage wedding={wedding} />
 */
export function DayConsolePage({ wedding }: DayConsolePageProps) {
  const { canOpen } = useRunOfShowPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <ConsoleLoading />;
  if (!canOpen) return <EmptyState icon="lock" title="The wedding’s day isn’t part of your role" />;
  return <OpenConsole wedding={wedding} />;
}
