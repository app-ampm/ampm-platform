import type { DayFunction, Shift } from "@ampm/core";
import { Card, Row, Stack, Text } from "@ampm/ui";

import { DutyButtons } from "./duty-buttons";
import { dutyDetail, dutyTitle, shiftNow } from "./duty.format";

export interface MyDutyProps {
  readonly projectId: string;
  /** The reader's own, and nobody else's. */
  readonly shifts: readonly Shift[];
  readonly functions: readonly DayFunction[];
  readonly now: Date;
}

/**
 * The reader's own shift that matters now, with the press that says they are there (D-421): on the day's console, on their
 * own times and on the team's first page. Nothing for somebody with none.
 *
 *   <MyDuty projectId={wedding.id} shifts={own} functions={functions} now={now} />
 */
export function MyDuty({ projectId, shifts, functions, now }: MyDutyProps) {
  const shift = shiftNow(shifts, now);
  if (!shift) return null;
  return (
    <Card tone="paper" className="gap-3 rounded-2xl p-4.5" testID="my-duty">
      <Row gap={4} justify="between" align="center" wrap>
        <Stack gap={1} className="min-w-48 flex-1">
          <Text variant="heading" accessibilityRole="header" className="text-xl md:text-2xl">
            {dutyTitle(shift)}
          </Text>
          <Text tone="muted">{dutyDetail(shift, functions, now)}</Text>
          {shift.notes ? <Text>{shift.notes}</Text> : null}
        </Stack>
        <DutyButtons {...{ projectId, shift, now }} isMine />
      </Row>
    </Card>
  );
}
