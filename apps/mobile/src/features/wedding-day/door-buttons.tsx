import { Row, type IconName } from "@ampm/ui";

import { DayButton } from "./day-button";

/** One thing that can be done about a line of the day; left out where it is not the reader's. */
export interface Door {
  readonly key: string;
  readonly label: string;
  readonly icon?: IconName | undefined;
  readonly isBusy?: boolean | undefined;
  readonly onPress: (() => void) | undefined;
}

export interface DoorButtonsProps {
  readonly doors: readonly Door[];
  /** The line's own: each button is "<testID>-<key>", and they stand in "<testID>-doors". */
  readonly testID: string;
  readonly className?: string | undefined;
}

/**
 * What can be done about a line that was unfolded, as a row of small buttons, large enough for a thumb on a phone.
 *
 *   <DoorButtons doors={[{ key: "change", label: "Change", onPress: change }]} testID={`act-${id}`} />
 */
export function DoorButtons({ doors, testID, className }: DoorButtonsProps) {
  const theirs = doors.filter(({ onPress }) => onPress !== undefined);
  if (theirs.length === 0) return null;
  return (
    <Row gap={2} wrap className={className} testID={`${testID}-doors`}>
      {theirs.map(({ key, label, icon, isBusy, onPress }) => (
        <DayButton
          key={key}
          atDesk="sm"
          variant="secondary"
          icon={icon}
          loading={isBusy}
          onPress={onPress}
          testID={`${testID}-${key}`}
        >
          {label}
        </DayButton>
      ))}
    </Row>
  );
}
