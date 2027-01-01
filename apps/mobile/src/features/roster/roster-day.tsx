import { useState } from "react";
import { View } from "react-native";

import type { DayFunction, Shift, WeddingRoster } from "@ampm/core";
import { Button, Row, Text, useLayoutAt } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { FunctionChips } from "@/features/wedding-readiness/function-chips";
import { functionWhen } from "@/features/wedding-readiness/readiness.format";

import type { ShiftTarget } from "./roster-form";
import { hoursOver, type Hours } from "./roster-hours";
import { clashIds } from "./roster-warnings";
import { isStanding, nextFunction, rosterRows, shiftsAt } from "./roster.format";
import { NAMES_WIDTH, ShiftDeskLine, ShiftPhoneLine } from "./shift-line";

export interface RosterDayProps {
  readonly roster: WeddingRoster;
  /** The function whose shifts show; null for those at no function. */
  readonly fn: DayFunction | null;
  /** Opens a shift, or a new one; left out for whoever only reads. */
  readonly onOpen: ((target: ShiftTarget) => void) | undefined;
}

/** The chip of what is at no function. */
const NONE = "none";

/** Which function shows: the one chosen, or the next one. Null for the shifts at none. */
export function useShownFunction({ functions }: WeddingRoster, now: Date) {
  const [chosen, onShow] = useState<string | null>(null);
  const fn =
    chosen === NONE
      ? null
      : (functions.find(({ id }) => id === chosen) ?? nextFunction(functions, now));
  return { fn, onShow };
}

interface RosterFunctionsProps extends Pick<RosterDayProps, "roster" | "fn"> {
  readonly onShow: (id: string) => void;
}

/** The wedding's functions to choose from, with a mark on those somebody can't be at (ARoster). */
export function RosterFunctions({ roster, fn, onShow }: RosterFunctionsProps) {
  const clashes = clashIds(roster);
  const isWaiting = (of: DayFunction | null): boolean =>
    shiftsAt(roster, of).some(({ id }) => clashes.has(id));
  const isAtNone = shiftsAt(roster, null).length > 0;
  return (
    <FunctionChips
      functions={[
        ...roster.functions.map((it) => ({ id: it.id, name: it.name, isWaiting: isWaiting(it) })),
        ...(isAtNone ? [{ id: NONE, name: "At no function", isWaiting: isWaiting(null) }] : []),
      ]}
      shownId={fn?.id ?? NONE}
      onShow={onShow}
      testID="roster-functions"
    />
  );
}

/** The hours over the bars. Each row says its own. */
function HoursHead({ hours }: { readonly hours: Hours }) {
  return (
    <View className="flex-row pb-2.5" aria-hidden>
      <View className={NAMES_WIDTH} />
      <View className="h-4.5 flex-1">
        {hours.marks.map(({ label, at }) => (
          <Text
            key={label + String(at)}
            tone="muted"
            className="absolute text-xs tabular-nums"
            style={{ left: `${at * 100}%` }}
          >
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Who is on the roster and not at this function: a press puts them on it. */
function WhoIsOff({ roster, fn, onOpen }: RosterDayProps) {
  if (!fn) return null;
  const isHere = ({ functionId }: Shift): boolean => functionId === fn.id;
  const off = rosterRows(roster).filter(({ shifts, isGone }) => !isGone && !shifts.some(isHere));
  if (off.length === 0) return null;
  return (
    <Row gap={4} wrap align="center" className="gap-y-0" testID="roster-off">
      <Text tone="muted" className="text-sm">
        {`Off the ${fn.name}:`}
      </Text>
      {off.map(({ person }) =>
        onOpen ? (
          <Button
            key={person.id}
            variant="link"
            size="sm"
            accessibilityLabel={`${person.name} is off. Put them on the ${fn.name}`}
            onPress={() => onOpen({ shift: "new", userId: person.id, function: fn })}
            testID={`off-${person.id}-${fn.id}`}
          >
            {person.name}
          </Button>
        ) : (
          <Text key={person.id} className="text-sm">
            {person.name}
          </Text>
        ),
      )}
    </Row>
  );
}

function Shifts({ roster, fn, onOpen }: RosterDayProps) {
  const isTimeline = useLayoutAt("md");
  const { functions } = roster;
  const shifts = shiftsAt(roster, fn);
  const hours = hoursOver(shifts);
  const clashes = clashIds(roster);
  const known = new Set(roster.people.map(({ id }) => id));
  if (!hours) return <Text>Nobody is on it yet.</Text>;
  const lineOf = (shift: Shift) => {
    const line = {
      ...{ shift, fn, functions },
      isClash: isStanding(shift) && clashes.has(shift.id),
      isGone: !known.has(shift.person.id),
      onPress: onOpen && (() => onOpen({ shift })),
    };
    return isTimeline ? (
      <ShiftDeskLine key={shift.id} {...line} hours={hours} />
    ) : (
      <ShiftPhoneLine key={shift.id} {...line} />
    );
  };
  return (
    <View>
      {isTimeline ? <HoursHead hours={hours} /> : null}
      <RowList>{shifts.map(lineOf)}</RowList>
    </View>
  );
}

/**
 * Who is at one function, from when to when (ARoster, TW-72): a line for each shift, at a desk with a bar over the hours,
 * and under them who of the roster is not there.
 *
 *   <RosterDay roster={roster} fn={sangeet} onOpen={open} />
 */
export function RosterDay(props: RosterDayProps) {
  const { fn } = props;
  return (
    <View className="gap-4.5" testID="roster-table">
      {fn ? (
        <Text className="text-md">
          {[functionWhen({ function: fn }), fn.venue].filter(Boolean).join(". ")}
        </Text>
      ) : null}
      <Shifts {...props} />
      <WhoIsOff {...props} />
    </View>
  );
}
