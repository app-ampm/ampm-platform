import type { Cue, LiveSheet } from "@ampm/core";
import { Button, Card, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { nowWord, whenWords } from "./live.format";
import { whoseCue } from "./run-of-show.format";
import type { LivePresses } from "./use-live-presses";

const LATE_MINUTES = 5;

export interface LiveNowProps {
  readonly live: LiveSheet;
  readonly presses: LivePresses;
  /** Whether it is the reader's to say where a moment is. */
  readonly mayMove: (cue: Cue) => boolean;
  /** Whether they write the sheet, and so move its times. */
  readonly canShift: boolean;
  readonly isTheirs: (cue: Cue) => boolean;
  /** Ask why a moment is skipped. */
  readonly onSkip: (cue: Cue) => void;
}

/** One that lasts a while is started first; any other is over as soon as it has happened. */
const isToStart = ({ status, endsAt }: Cue): boolean => status === "pending" && endsAt !== null;

function MainButton({ cue, presses }: { readonly cue: Cue; readonly presses: LivePresses }) {
  const isStart = isToStart(cue);
  return (
    <Button
      size="lg"
      fullWidth
      variant={isStart ? "primary" : "highlight"}
      icon={isStart ? "activity" : undefined}
      loading={presses.isBusy}
      onPress={() => presses.move(cue, isStart ? "in_progress" : "done")}
      testID={isStart ? "live-start" : "live-done"}
    >
      {isStart ? "Start it" : "Mark done"}
    </Button>
  );
}

interface PressProps {
  readonly label: string;
  readonly onPress: (() => void) | undefined;
  readonly isBusy: boolean;
  readonly testID: string;
}

const Press = ({ label, onPress, isBusy, testID }: PressProps) =>
  onPress ? (
    <Button
      variant="secondary"
      className="grow"
      disabled={isBusy}
      onPress={onPress}
      testID={testID}
    >
      {label}
    </Button>
  ) : null;

/** The smaller presses: the times moved on, the moment left out, and the last press taken back. */
function OtherButtons({ live, presses, mayMove, canShift, onSkip }: LiveNowProps) {
  const { current, coming } = live;
  // What goes on is not to come any more: its delay moves whatever follows it.
  const from = current?.status === "pending" ? current : coming[0];
  const { undo, isBusy } = presses;
  const late = canShift && from ? () => presses.late(from, LATE_MINUTES) : undefined;
  const skip = current && mayMove(current) ? () => onSkip(current) : undefined;
  return (
    <Row gap={2.5} wrap>
      <Press label={`${LATE_MINUTES} min late`} onPress={late} isBusy={isBusy} testID="live-late" />
      <Press label="Skip it" onPress={skip} isBusy={isBusy} testID="live-skip" />
      <Press label="Undo last" onPress={undo} isBusy={isBusy} testID="live-undo" />
    </Row>
  );
}

/** Nothing is left to see to: every moment is over or was skipped. */
const AllOver = () => (
  <Stack gap={1}>
    <Text variant="heading">Everything on the sheet is done</Text>
    <Text tone="muted">Say that the function is over on the wedding’s checks.</Text>
  </Stack>
);

/**
 * The moment to see to, on a card of its own with what can be pressed (Team-Live).
 *
 *   <LiveNow live={liveSheet(cues, now)} presses={presses} mayMove={mayMove} … />
 */
export function LiveNow(props: LiveNowProps) {
  const { live, presses, mayMove, isTheirs } = props;
  const { current } = live;
  return (
    <Card tone="paper" className="gap-3.5 rounded-2xl p-4.5" testID="live-now">
      {current ? (
        <>
          <Row gap={3} align="center" wrap>
            <StatusChip label={nowWord(live)} tone="danger" icon="clock" />
            <Text weight="bold">{whenWords(current)}</Text>
          </Row>
          <Stack gap={1}>
            <Text variant="heading" accessibilityRole="header">
              {current.title}
            </Text>
            <Text weight="bold">
              {isTheirs(current) ? "You call it" : whoseCue(current) || "Nobody calls it yet"}
            </Text>
            {current.notes ? <Text tone="muted">{current.notes}</Text> : null}
          </Stack>
          {mayMove(current) ? <MainButton cue={current} presses={presses} /> : null}
        </>
      ) : (
        <AllOver />
      )}
      <OtherButtons {...props} />
    </Card>
  );
}
