import type { WeddingRoster } from "@ampm/core";
import { EmptyState, ListItem, Section, Text } from "@ampm/ui";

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
        icon="calendar"
        title="You have no times here yet"
        description="They are here, and on your calendar, once they are sent to you."
        testID="roster-own-none"
      />
    );
  }
  return (
    <Section title="Your times" titleClassName="lg:text-3xl" testID="roster-own">
      <RowList>
        {shifts.map((shift) => {
          const { title, detail, notes } = ownShift(shift, functions);
          const times = shiftTimes(shift);
          return (
            <ListItem
              key={shift.id}
              tone="plain"
              title={title}
              subtitle={detail}
              subtitleLines={4}
              {...(notes ? { footer: <Text className="text-md">{notes}</Text> } : {})}
              trailing={
                <Text tone="primary" className="text-md tabular-nums">
                  {times}
                </Text>
              }
              accessible
              accessibilityLabel={[`${title}, ${times}`, detail, notes].filter(Boolean).join(". ")}
              testID={`own-${shift.id}`}
            />
          );
        })}
      </RowList>
    </Section>
  );
}
