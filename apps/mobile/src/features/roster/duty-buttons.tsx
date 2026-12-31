import { useMarkDuty, type DutyMark } from "@ampm/api-client";
import { dutyPress, type Shift } from "@ampm/core";
import { Button, Row, useLayoutAt } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { DUTY_LABELS, DUTY_TO } from "./duty.format";

export interface DutyButtonsProps {
  readonly projectId: string;
  readonly shift: Shift;
  readonly now: Date;
  /** The reader's own shift, and not somebody else's whose roster they write. */
  readonly isMine: boolean;
  /** Saying that somebody is there is what the page is for: its one gold button. */
  readonly isMain?: boolean | undefined;
}

/**
 * Say that somebody is there, or that they went, and take it back (TW-72, D-421). Nothing while it is too early to say.
 * It works without a signal on a phone that keeps the wedding.
 *
 *   <DutyButtons projectId={projectId} shift={shift} now={now} isMine />
 */
export function DutyButtons(props: DutyButtonsProps) {
  const { projectId, shift, now, isMine, isMain = false } = props;
  const isDesk = useLayoutAt("md");
  const mark = useMarkDuty(projectId);
  const change = useSheetChange(() => undefined);
  const press = dutyPress(shift, now);
  if (press === null) return null;
  const label = DUTY_LABELS[isMine ? "mine" : "theirs"][press];
  const of = isMine ? "" : `${shift.person.name}: `;
  const say = (status: DutyMark["status"]): void => {
    if (!mark.isPending) change(mark, { shift, status }, () => null);
  };
  // On a phone it is pressed on the way, with one hand.
  const size = !isDesk ? "lg" : isMine ? "md" : "sm";
  return (
    <Row gap={2.5} wrap align="center">
      <Button
        size={size}
        variant={press === "here" && isMain ? "primary" : "secondary"}
        loading={mark.isPending}
        onPress={() => say(DUTY_TO[press])}
        accessibilityLabel={`${of}${label}`}
        testID={`duty-${press}-${shift.id}`}
      >
        {label}
      </Button>
      {press === "gone" && isMine ? (
        <Button
          size={size}
          variant="link"
          disabled={mark.isPending}
          onPress={() => say("confirmed")}
          testID={`duty-not-yet-${shift.id}`}
        >
          Not here yet
        </Button>
      ) : null}
    </Row>
  );
}
