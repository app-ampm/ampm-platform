import { Pressable, View } from "react-native";

import { ON_SITE_ROLE_WORDS, type DayFunction, type Shift } from "@ampm/core";
import { cn, focusRingStyles, Icon, ListItem, pressableRowStyles, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";

import { placeUnder, type Hours } from "./roster-hours";
import { isStanding, otherDay, shiftNews, shiftSpoken, shiftTimes } from "./roster.format";

export interface ShiftLineProps {
  readonly shift: Shift;
  /** The function it stands under; null where it is at none. */
  readonly fn: DayFunction | null;
  readonly functions: readonly DayFunction[];
  /** Its person is somewhere else at the same time. */
  readonly isClash: boolean;
  /** They have times here and are off the wedding's team. */
  readonly isGone: boolean;
  /** Opens it; left out for whoever only reads. */
  readonly onPress: (() => void) | undefined;
}

const CLASH = "Two places at once";
const GONE = "Isn’t on the wedding any more";

/** What is new of a shift, or the day where that is not the function's. */
function smallWords({ shift, fn }: Pick<ShiftLineProps, "shift" | "fn">): string | null {
  if (!isStanding(shift)) return `Was ${shiftTimes(shift)}`;
  return [otherDay(shift, fn), shiftNews(shift)].filter(Boolean).join(". ") || null;
}

const spoken = ({ shift, functions, isClash, isGone }: ShiftLineProps): string =>
  [shiftSpoken(shift, functions), isClash ? CLASH : null, isGone ? GONE : null]
    .filter(Boolean)
    .join(". ");

/**
 * One shift on a phone (AmRoster): who and what for, and their times at the end of the row.
 *
 *   <ShiftPhoneLine shift={shift} fn={sangeet} functions={functions} isClash={false} isGone={false} onPress={open} />
 */
export function ShiftPhoneLine(props: ShiftLineProps) {
  const { shift, isClash, isGone, onPress } = props;
  const isOn = isStanding(shift);
  const small = smallWords(props);
  return (
    <ListItem
      tone="plain"
      title={shift.person.name}
      titleLines={2}
      subtitle={ON_SITE_ROLE_WORDS[shift.role]}
      {...(small || isGone
        ? {
            footer: (
              <Text tone={isGone ? "accent" : "muted"} className="text-xs">
                {[small, isGone ? GONE : null].filter(Boolean).join(". ")}
              </Text>
            ),
          }
        : {})}
      trailing={
        <View className="items-end gap-0.5">
          <Text tone={isOn ? "primary" : "muted"} className="text-md tabular-nums">
            {isOn ? shiftTimes(shift) : "Off"}
          </Text>
          {isClash ? <StatusMark label={CLASH} tone="danger" /> : null}
        </View>
      }
      showChevron={onPress !== undefined}
      onPress={onPress}
      accessible
      accessibilityLabel={spoken(props)}
      testID={`shift-${shift.id}`}
    />
  );
}

/** A bar this much of the row or less has no room for its words, which then stand beside it. */
const TIGHT = 0.2;
const percent = (part: number): `${number}%` => `${part * 100}%`;

function besideOf(start: number, end: number) {
  return end < 1 - TIGHT ? { left: percent(end) } : { right: percent(1 - start) };
}

interface BarProps extends Pick<ShiftLineProps, "shift" | "isClash"> {
  readonly hours: Hours;
}

/** What they are there for, over the hours they are. */
function Bar({ shift, isClash, hours }: BarProps) {
  const { start, end } = placeUnder(hours, shift);
  const isOn = isStanding(shift);
  const isTight = end - start < TIGHT;
  const words = (
    <Text
      weight="semibold"
      tone={isClash ? "accent" : isOn ? "primary" : "muted"}
      numberOfLines={1}
      className="min-w-0 shrink text-sm"
    >
      {isOn ? ON_SITE_ROLE_WORDS[shift.role] : "Off"}
    </Text>
  );
  return (
    <>
      <View
        className={cn(
          "absolute h-10 flex-row items-center gap-2 overflow-hidden rounded",
          isTight ? "justify-center" : "px-3",
          isOn ? "bg-highlight" : "border border-dashed border-strong",
          isClash && "border border-brand bg-surface-elevated",
        )}
        style={{ left: percent(start), width: percent(end - start) }}
      >
        {isClash ? <Icon name="alert-circle" size="xs" tone="accent" /> : null}
        {isTight ? null : words}
      </View>
      {isTight ? (
        <View className="absolute h-10 justify-center px-2" style={besideOf(start, end)}>
          {words}
        </View>
      ) : null}
    </>
  );
}

/** How wide the names are, before the hours. */
export const NAMES_WIDTH = "w-48";

function Name({ shift, fn, isGone }: Pick<ShiftLineProps, "shift" | "fn" | "isGone">) {
  const small = smallWords({ shift, fn });
  const times = isStanding(shift) ? shiftTimes(shift) : null;
  return (
    <View className={cn("shrink-0 pr-3", NAMES_WIDTH)}>
      <Text weight="semibold" tone="primary" className="text-md">
        {shift.person.name}
      </Text>
      <Text tone="muted" className="text-xs tabular-nums">
        {[times, small].filter(Boolean).join(". ")}
      </Text>
      {isGone ? (
        <Text tone="accent" className="text-xs">
          {GONE}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * One shift at a desk (ARoster): who, with their times, and a bar over the hours that says what for. Somebody who is in
 * two places at once has a gold line round both.
 *
 *   <ShiftDeskLine shift={shift} fn={sangeet} hours={hours} functions={functions} isClash isGone={false} onPress={open} />
 */
export function ShiftDeskLine({ hours, ...props }: ShiftLineProps & { readonly hours: Hours }) {
  const { shift, fn, isClash, isGone, onPress } = props;
  const row = "min-h-15 flex-row items-center border-t border-subtle py-2";
  const body = (
    <>
      <Name shift={shift} fn={fn} isGone={isGone} />
      <View className="h-10 flex-1 justify-center">
        {hours.marks.map(({ label, at }) => (
          <View
            key={label + String(at)}
            className="absolute h-10 border-l border-subtle"
            style={{ left: percent(at) }}
          />
        ))}
        <Bar shift={shift} isClash={isClash} hours={hours} />
      </View>
    </>
  );
  const testID = `shift-${shift.id}`;
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={spoken(props)} className={row} testID={testID}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      role="button"
      accessibilityLabel={spoken(props)}
      onPress={onPress}
      className={cn(row, pressableRowStyles, focusRingStyles)}
      testID={testID}
    >
      {body}
    </Pressable>
  );
}
