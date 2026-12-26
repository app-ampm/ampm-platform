import type { WeddingRoster } from "@ampm/core";
import { EmptyState, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";

import { ownShift, shiftTimes } from "./roster.format";

export interface OwnShiftsProps {
  readonly roster: WeddingRoster;
}

/**
 * The reader's own times at the wedding, for whoever writes no roster (TW-72, D-409).
 *
 *   <OwnShifts roster={roster} />
 */
export function OwnShifts({ roster: { shifts, functions } }: OwnShiftsProps) {
  if (shifts.length === 0) {
    return (
      <EmptyState
        icon="clock"
        title="You have no times here yet"
        description="They are here, and on your calendar, once they are sent to you."
        testID="roster-own-none"
      />
    );
  }
  return (
    <Panel title="Your times" testID="roster-own">
      <RowList>
        {shifts.map((shift, index) => {
          const { title, detail, notes } = ownShift(shift, functions);
          const times = shiftTimes(shift);
          return (
            <PhoneRow
              key={shift.id}
              title={title}
              detail={detail}
              standing={notes}
              trailing={
                <Text weight="extrabold" className="tabular-nums">
                  {times}
                </Text>
              }
              label={[`${title}, ${times}`, detail, notes].filter(Boolean).join(". ")}
              isFirst={index === 0}
              testID={`own-${shift.id}`}
            />
          );
        })}
      </RowList>
    </Panel>
  );
}
