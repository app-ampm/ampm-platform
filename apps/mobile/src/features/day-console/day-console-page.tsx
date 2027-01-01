import { useState, type ReactNode } from "react";

import { useMe, useRoster, useRunOfShow } from "@ampm/api-client";
import type { WeddingProjectStaffView, WeddingRunOfShow } from "@ampm/core";
import { EmptyState, SectionError, Skeleton, Stack, useLayoutAt } from "@ampm/ui";

import { useCheckInPermissions } from "@/features/check-ins/use-check-in-permissions";
import { SavedMark } from "@/features/day-phone/saved-mark";
import { useIncidentPermissions } from "@/features/incidents/use-incident-permissions";
import { useMinute } from "@/features/inbox/use-minute";
import { MyDuty } from "@/features/roster/my-duty";
import { useRosterPermissions } from "@/features/roster/use-roster-permissions";
import { isGoingOn } from "@/features/run-of-show/live.format";
import { useRunOfShowPermissions } from "@/features/run-of-show/use-run-of-show-permissions";
import { useTravelPermissions } from "@/features/travel/use-travel-permissions";
import { WeddingHead } from "@/features/weddings/wedding-head";

import { ArrivingPanel, type ConsolePartProps } from "./arriving-panel";
import { ConsoleLayout, type ConsoleParts } from "./console-layout";
import { ConsoleReport, ConsoleReportButton } from "./console-report";
import { consoleHead, functionInHand, todaysFunctions } from "./console.format";
import { DoorPanel } from "./door-panel";
import { DutyPanel } from "./duty-panel";
import { IncidentsPanel } from "./incidents-panel";
import { LiveFunction } from "./live-function";
import { NextFunction } from "./next-function";
import { TodaysFunctions } from "./todays-functions";

/** How often the roster and the arrivals are read again while a function goes on (D-421). */
const LIVE_EVERY_MS = 20_000;

export interface DayConsolePageProps {
  readonly wedding: WeddingProjectStaffView;
}

const ConsoleLoading = () => (
  <Stack gap={4.5} testID="console-loading">
    <Skeleton className="h-80 w-full rounded-md" />
    <Skeleton className="h-40 w-full rounded-md" />
  </Stack>
);

/** The reader's own shift; nothing where they have none. */
function OwnDuty({ wedding: { id: projectId }, now, refetchInterval }: ConsolePartProps) {
  const userId = useMe().data?.principal.userId;
  const { data } = useRoster(projectId, { refetchInterval });
  if (!data) return null;
  const { functions } = data;
  const shifts = data.shifts.filter(({ person }) => person.id === userId);
  return <MyDuty {...{ projectId, shifts, functions, now }} />;
}

/** What stands around the function in hand: only the parts that are the reader's. */
function useConsoleParts(
  part: ConsolePartProps,
  data: WeddingRunOfShow,
  report: ReactNode,
): ConsoleParts {
  const { wedding, now } = part;
  const roster = useRosterPermissions(wedding);
  const incidents = useIncidentPermissions(wedding);
  const travel = useTravelPermissions(wedding);
  const door = useCheckInPermissions(wedding);
  // Once the wedding is closed nobody is due any more.
  const isOver = wedding.status === "closed";
  return {
    duty: roster.canOpen ? <OwnDuty {...part} /> : null,
    door: door.canOpen ? <DoorPanel {...part} /> : null,
    incidents: incidents.canOpen ? <IncidentsPanel {...part} report={report} /> : null,
    roster: roster.readsAll && !isOver ? <DutyPanel {...part} /> : null,
    arriving: travel.canOpen && !isOver ? <ArrivingPanel {...part} /> : null,
    today: (
      <TodaysFunctions projectId={wedding.id} functions={todaysFunctions(data.functions, now)} />
    ),
  };
}

interface ConsoleProps extends DayConsolePageProps {
  readonly data: WeddingRunOfShow;
}

interface InHandProps extends ConsoleProps {
  readonly now: Date;
  /** On a phone, under what is open; null at a desk, whose page has it at its top. */
  readonly report: ReactNode;
}

/** The function that goes on or comes next, with everything else of the day around it. */
function InHand({ wedding, data, now, report }: InHandProps) {
  const may = useRunOfShowPermissions(wedding);
  const { functions } = data;
  const goingOn = functions.filter(({ function: fn }) => isGoingOn(fn)).length;
  const part = { wedding, now, refetchInterval: goingOn > 0 ? LIVE_EVERY_MS : undefined };
  const parts = useConsoleParts(part, data, report);
  const entry = functionInHand(functions, now);
  if (entry && isGoingOn(entry.function)) {
    const isNamed = goingOn > 1;
    return (
      <LiveFunction key={entry.function.id} {...{ wedding, entry, may, now, isNamed, parts }} />
    );
  }
  const hand = entry ? <NextFunction projectId={wedding.id} entry={entry} now={now} /> : null;
  return <ConsoleLayout {...parts} hand={hand} sheet={null} />;
}

function Console({ wedding, data }: ConsoleProps) {
  const now = useMinute();
  const isWide = useLayoutAt("md");
  const { canReport } = useIncidentPermissions(wedding);
  const [isReporting, setReporting] = useState(false);
  const button = canReport ? (
    <ConsoleReportButton
      projectId={wedding.id}
      isMain={!isWide}
      onPress={() => setReporting(true)}
    />
  ) : null;
  return (
    <>
      <WeddingHead
        wedding={wedding}
        section="today"
        {...consoleHead(data.functions, now)}
        actions={isWide ? button : undefined}
      />
      <Stack gap={5} testID="day-console">
        <SavedMark />
        <InHand {...{ wedding, data, now }} report={isWide ? null : button} />
      </Stack>
      {canReport ? (
        <ConsoleReport
          projectId={wedding.id}
          isOpen={isReporting}
          onClose={() => setReporting(false)}
        />
      ) : null}
    </>
  );
}

function OpenConsole({ wedding }: DayConsolePageProps) {
  const { data, isError, error, refetch } = useRunOfShow(wedding.id);
  if (data && data.functions.length > 0) return <Console wedding={wedding} data={data} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="today" />
      {data ? (
        <EmptyState
          icon="activity"
          title="No functions yet"
          description="Once the wedding has functions, this page is where its day is run from."
          testID="console-none"
        />
      ) : isError ? (
        <SectionError title="The day" error={error} onRetry={() => void refetch()} />
      ) : (
        <ConsoleLoading />
      )}
    </>
  );
}

/**
 * TW-76, the console of a wedding's day (ALive, D-421): the function that goes on with the moment to see to, what is open,
 * who is on duty and who arrives. It is put together from the wedding's other pages, so it works without a signal wherever
 * they do, and shows each reader the parts that are theirs.
 *
 *   <DayConsolePage wedding={wedding} />
 */
export function DayConsolePage({ wedding }: DayConsolePageProps) {
  const { canOpen } = useRunOfShowPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (isKnown && canOpen) return <OpenConsole wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="today" />
      {isKnown ? (
        <EmptyState icon="lock" title="The wedding’s day isn’t part of your role" />
      ) : (
        <ConsoleLoading />
      )}
    </>
  );
}
