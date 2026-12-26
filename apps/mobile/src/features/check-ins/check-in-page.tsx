import { useState } from "react";
import { View } from "react-native";

import { useCheckInList, useCheckIns, useMe } from "@ampm/api-client";
import type { CheckInList, WeddingCheckIns, WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, SectionError, SegmentedControl, Skeleton, Stack } from "@ampm/ui";

import { useMinute } from "@/features/inbox/use-minute";
import { PartHeading } from "@/features/shown-versions/part-heading";

import {
  doorLine,
  functionAtDoor,
  isDoorOpen,
  openingDoor,
  WHILE_THEY_COME_MS,
} from "./check-ins.format";
import { DoorCard } from "./door-card";
import { HomesAtDoor } from "./homes-at-door";
import { useCheckInPermissions } from "./use-check-in-permissions";

const TITLE = "Check guests in";

export interface CheckInPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const CheckInLoading = () => (
  <Stack gap={4.5} testID="check-in-loading">
    <Skeleton className="h-16 w-3/5 rounded-xl" />
    <Skeleton className="h-32 w-full rounded-3xl" />
    <Skeleton className="h-96 w-full rounded-3xl" />
  </Stack>
);

interface DoorProps extends CheckInPageProps {
  readonly data: WeddingCheckIns;
  readonly people: CheckInList;
}

function Door({ wedding, data: { functions }, people }: DoorProps) {
  const projectId = wedding.id;
  const now = useMinute();
  const isNow = functionAtDoor(functions, now) !== undefined;
  // The same answer as the page's own, asked for again and again while guests come.
  useCheckIns(projectId, { refetchInterval: isNow ? WHILE_THEY_COME_MS : undefined });
  const { canMark } = useCheckInPermissions(wedding);
  const [chosen, setChosen] = useState<string | null>(null);
  const entry =
    functions.find(({ function: fn }) => fn.id === chosen) ?? openingDoor(functions, now);
  if (!entry) {
    return (
      <EmptyState
        icon="party"
        title="No functions yet"
        description="Once the wedding has functions, their guests are checked in here."
        testID="check-in-none"
      />
    );
  }
  const { function: fn } = entry;
  return (
    <Stack gap={4.5} testID="check-in">
      <PartHeading title={TITLE} standing={doorLine(fn)} />
      {functions.length > 1 ? (
        <SegmentedControl
          accessibilityLabel="Functions"
          scrollable
          options={functions.map((each) => ({
            ...{ value: each.function.id, label: each.function.name },
          }))}
          value={fn.id}
          onChange={setChosen}
          testID="check-in-functions"
        />
      ) : null}
      <View className="gap-4.5 lg:flex-row lg:items-start">
        <View className="lg:w-80">
          <DoorCard entry={entry} now={now} />
        </View>
        <HomesAtDoor
          key={fn.id}
          {...{ projectId, entry, homes: people.homes }}
          canMark={canMark && isDoorOpen(fn, now)}
        />
      </View>
    </Stack>
  );
}

function OpenDoor({ wedding }: CheckInPageProps) {
  const checkIns = useCheckIns(wedding.id);
  const people = useCheckInList(wedding.id);
  if (checkIns.data && people.data) {
    return <Door wedding={wedding} data={checkIns.data} people={people.data} />;
  }
  const error = checkIns.data ? people.error : checkIns.error;
  if (!error) return <CheckInLoading />;
  const retry = (): void => {
    void checkIns.refetch();
    void people.refetch();
  };
  return <SectionError title={TITLE} error={error} onRetry={retry} />;
}

/**
 * TW-50, who comes into a function (board Team-FindGuest, D-422): one function at a time, how full it is, and its guests by
 * household with one press for each. It works without a signal on a phone that keeps the wedding.
 *
 *   <CheckInPage wedding={wedding} />
 */
export function CheckInPage({ wedding }: CheckInPageProps) {
  const { canOpen } = useCheckInPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (!isKnown) return <CheckInLoading />;
  if (!canOpen)
    return <EmptyState icon="lock" title="Checking guests in isn’t part of your role" />;
  return <OpenDoor wedding={wedding} />;
}
