import { useState } from "react";
import { View } from "react-native";

import { useCheckInList, useCheckIns, useMe } from "@ampm/api-client";
import type {
  CheckInHome,
  CheckInList,
  FunctionCheckIns,
  WeddingCheckIns,
  WeddingProjectStaffView,
} from "@ampm/core";
import { EmptyState, FilterChip, SectionError, Skeleton, Stack, useLayoutAt } from "@ampm/ui";

import { ListTools } from "@/components/list-tools";
import { PageColumns } from "@/components/page-columns";
import { SearchField } from "@/components/search-field";
import { WorksHere } from "@/features/day-phone/works-here";
import { useMinute } from "@/features/inbox/use-minute";
import { WeddingHead } from "@/features/weddings/wedding-head";

import {
  doorLine,
  functionAtDoor,
  isDoorOpen,
  openingDoor,
  WHILE_THEY_COME_MS,
  type DoorList,
} from "./check-ins.format";
import { DoorCount } from "./door-count";
import { HomesAtDoor } from "./homes-at-door";
import { JustCameIn } from "./just-came-in";
import { useCheckInPermissions } from "./use-check-in-permissions";

const TITLE = "Check guests in";

export interface CheckInPageProps {
  readonly wedding: WeddingProjectStaffView;
}

const CheckInLoading = () => (
  <Stack gap={4.5} testID="check-in-loading">
    <Skeleton className="h-12 w-full" />
    <Skeleton className="h-48 w-full" />
    <Skeleton className="h-96 w-full" />
  </Stack>
);

interface AtDoorProps {
  readonly projectId: string;
  readonly homes: readonly CheckInHome[];
  readonly entry: FunctionCheckIns;
  readonly canMark: boolean;
  readonly now: Date;
}

/** One function's door. A phone has the count first, then the search over the list (AmDoorCheck). */
function AtDoor({ entry, now, ...rest }: AtDoorProps) {
  const [words, setWords] = useState("");
  const [list, setList] = useState<DoorList>("to-come");
  const isWide = useLayoutAt("lg");
  const search = (
    <SearchField
      label="Find a guest by name"
      onSearch={setWords}
      initialWords={words}
      testID="check-in-search"
    />
  );
  const door = { ...rest, entry };
  return (
    <Stack gap={4}>
      {isWide ? search : null}
      <PageColumns
        look="close"
        isSideFirst
        main={
          <>
            <View className="gap-4">
              {isWide ? null : search}
              <HomesAtDoor {...door} {...{ words, list }} onList={setList} />
            </View>
            {words === "" && list !== "in" ? <JustCameIn {...door} /> : null}
          </>
        }
        side={
          <>
            <DoorCount entry={entry} now={now} />
            {rest.canMark ? (
              <WorksHere text="The guest list is on your phone. What you press goes out when the signal is back." />
            ) : null}
          </>
        }
      />
    </Stack>
  );
}

interface FunctionChipsProps {
  readonly functions: readonly FunctionCheckIns[];
  readonly value: string;
  readonly onChange: (functionId: string) => void;
}

/** Whose door it is, where a wedding has more than one function. */
function FunctionChips({ functions, value, onChange }: FunctionChipsProps) {
  if (functions.length < 2) return null;
  return (
    <ListTools isRolling testID="check-in-functions">
      {functions.map(({ function: { id, name } }) => (
        <FilterChip
          key={id}
          label={name}
          selected={id === value}
          onPress={() => onChange(id)}
          className="py-1.5 md:py-0"
          testID={`check-in-function-${id}`}
        />
      ))}
    </ListTools>
  );
}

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
      <>
        <WeddingHead wedding={wedding} section="check-in" title={TITLE} />
        <EmptyState
          icon="party"
          title="No functions yet"
          description="Once the wedding has functions, their guests are checked in here."
          testID="check-in-none"
        />
      </>
    );
  }
  const { function: fn } = entry;
  return (
    <>
      <WeddingHead wedding={wedding} section="check-in" title={TITLE} line={doorLine(fn)} />
      <Stack gap={6} testID="check-in">
        <FunctionChips functions={functions} value={fn.id} onChange={setChosen} />
        <AtDoor
          key={fn.id}
          {...{ projectId, entry, now }}
          homes={people.homes}
          canMark={canMark && isDoorOpen(fn, now)}
        />
      </Stack>
    </>
  );
}

function OpenDoor({ wedding }: CheckInPageProps) {
  const checkIns = useCheckIns(wedding.id);
  const people = useCheckInList(wedding.id);
  if (checkIns.data && people.data) {
    return <Door wedding={wedding} data={checkIns.data} people={people.data} />;
  }
  const error = checkIns.data ? people.error : checkIns.error;
  const retry = (): void => {
    void checkIns.refetch();
    void people.refetch();
  };
  return (
    <>
      <WeddingHead wedding={wedding} section="check-in" title={TITLE} />
      {error ? (
        <SectionError title="Who is in" error={error} onRetry={retry} />
      ) : (
        <CheckInLoading />
      )}
    </>
  );
}

/**
 * TW-50, who comes into a function (ADoorCheck, D-422): one function at a time, how full it is, and its guests by
 * household with one press for all of it and one for each. It works without a signal on a phone that keeps the wedding.
 *
 *   <CheckInPage wedding={wedding} />
 */
export function CheckInPage({ wedding }: CheckInPageProps) {
  const { canOpen } = useCheckInPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  if (canOpen) return <OpenDoor wedding={wedding} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="check-in" title={TITLE} />
      {isKnown ? (
        <EmptyState icon="lock" title="Checking guests in isn’t part of your role" />
      ) : (
        <CheckInLoading />
      )}
    </>
  );
}
