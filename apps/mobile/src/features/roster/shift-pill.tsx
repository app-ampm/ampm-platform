import type { DayFunction, Shift } from "@ampm/core";
import { Card, cn, Text } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";

import { isStanding, otherDay, shiftNews, shiftSpoken, shiftTimes } from "./roster.format";

export interface ShiftPillProps {
  readonly shift: Shift;
  /** The function it stands under; null where it is at none. */
  readonly fn: DayFunction | null;
  readonly functions: readonly DayFunction[];
  /** Opens it; left out for whoever only reads. */
  readonly onPress: ((shift: Shift) => void) | undefined;
}

/**
 * One shift in its function's colour, with its times (Admin-Roster); under them what is new of it, or the day where that is
 * not the function's.
 *
 *   <ShiftPill shift={shift} fn={sangeet} functions={functions} onPress={open} />
 */
export function ShiftPill({ shift, fn, functions, onPress }: ShiftPillProps) {
  const isOn = isStanding(shift);
  const small = isOn
    ? [otherDay(shift, fn), shiftNews(shift)].filter(Boolean).join(". ")
    : `Was ${shiftTimes(shift)}`;
  const spoken = shiftSpoken(shift, functions);
  const press = onPress && { onPress: () => onPress(shift) };
  return (
    <Card
      tone={isOn && fn ? functionLook({ key: fn.typeKey }).tone : "flat"}
      padding="none"
      className={cn("min-h-touch justify-center rounded px-3.5 py-2 md:rounded", press && "w-full")}
      accessibilityLabel={spoken}
      {...(press ?? { accessible: true })}
      testID={`shift-${shift.id}`}
    >
      <Text weight="bold" className="tabular-nums">
        {isOn ? shiftTimes(shift) : "Off"}
      </Text>
      {small ? (
        <Text variant="caption" tone="inherit" className="text-primary">
          {small}
        </Text>
      ) : null}
    </Card>
  );
}
