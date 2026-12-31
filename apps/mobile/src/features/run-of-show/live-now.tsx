import type { Cue, LiveSheet } from "@ampm/core";
import { Button, ProgressBar, Row, Stack, Text } from "@ampm/ui";

import { DayButton } from "@/features/wedding-day/day-button";
import { NowButtons, NowTitle } from "@/features/wedding-day/now-card";

import { momentShare, nextWords } from "./live-moment";
import { whenWords } from "./live.format";
import { whoseCue } from "./run-of-show.format";
import type { LivePresses } from "./use-live-presses";

const LATE_MINUTES = 5;

export interface LiveNowProps {
  readonly live: LiveSheet;
  readonly now: Date;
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
      className="md:flex-1"
      loading={presses.isBusy}
      onPress={() => presses.move(cue, isStart ? "in_progress" : "done")}
      testID={isStart ? "live-start" : "live-done"}
    >
      {isStart ? "Start it" : "Mark done"}
    </Button>
  );
}

/** The two large presses: where the moment is, and the times moved on. */
function MainButtons({ live, presses, mayMove, canShift }: LiveNowProps) {
  const { current, coming } = live;
  // What goes on is not to come any more: its delay moves whatever follows it.
  const from = current?.status === "pending" ? current : coming[0];
  const mine = current && mayMove(current) ? current : null;
  const late = canShift && from ? () => presses.late(from, LATE_MINUTES) : undefined;
  if (!mine && !late) return null;
  return (
    <NowButtons>
      {mine ? <MainButton cue={mine} presses={presses} /> : null}
      {late ? (
        <Button
          size="lg"
          fullWidth
          variant="secondary"
          className="md:flex-1"
          disabled={presses.isBusy}
          onPress={late}
          testID="live-late"
        >
          {`${LATE_MINUTES} min late`}
        </Button>
      ) : null}
    </NowButtons>
  );
}

/** The quiet ones: the moment left out, and the last press taken back. */
function QuietButtons({ live: { current }, presses, mayMove, onSkip }: LiveNowProps) {
  const { undo, isBusy } = presses;
  const skip = current && mayMove(current) ? () => onSkip(current) : undefined;
  if (!skip && !undo) return null;
  return (
    <Row gap={6} wrap className="-my-2">
      {skip ? (
        <DayButton variant="link" atDesk="sm" disabled={isBusy} onPress={skip} testID="live-skip">
          Skip it
        </DayButton>
      ) : null}
      {undo ? (
        <DayButton variant="link" atDesk="sm" disabled={isBusy} onPress={undo} testID="live-undo">
          Undo last
        </DayButton>
      ) : null}
    </Row>
  );
}

/** Nothing is left to see to: every moment is over or was skipped. */
const AllOver = () => (
  <Stack gap={1}>
    <NowTitle>Everything on the sheet is done</NowTitle>
    <Text tone="primary">Say that the function is over on the wedding’s checks.</Text>
  </Stack>
);

/** The moment itself: what it is, who calls it, what follows, and how far it has come. */
function Moment({
  cue,
  live,
  now,
  isTheirs,
}: Pick<LiveNowProps, "live" | "now" | "isTheirs"> & { readonly cue: Cue }) {
  const [next] = live.coming;
  const share = momentShare(cue, next, now);
  return (
    <>
      <Stack gap={1}>
        <NowTitle>{cue.title}</NowTitle>
        <Text weight="semibold" tone="primary">
          {isTheirs(cue) ? "You call it" : whoseCue(cue) || "Nobody calls it yet"}
        </Text>
        {cue.notes ? <Text tone="primary">{cue.notes}</Text> : null}
        {next ? (
          <Text tone="primary" testID={`live-next-${next.id}`}>
            {`${nextWords(next, now)}.`}
          </Text>
        ) : null}
      </Stack>
      {share === null ? null : (
        <ProgressBar value={share} label={cue.title} valueText={whenWords(cue)} />
      )}
    </>
  );
}

/**
 * The moment to see to, with what can be pressed (ALive, D-420).
 *
 *   <LiveNow live={liveSheet(cues, now)} now={now} presses={presses} mayMove={mayMove} … />
 */
export function LiveNow(props: LiveNowProps) {
  const { live, now, isTheirs } = props;
  const { current } = live;
  return (
    <Stack gap={5} testID="live-now">
      {current ? <Moment cue={current} {...{ live, now, isTheirs }} /> : <AllOver />}
      <MainButtons {...props} />
      <QuietButtons {...props} />
    </Stack>
  );
}
