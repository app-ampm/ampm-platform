import {
  indiaClock,
  liveSheet,
  type Cue,
  type FunctionRunOfShow,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { Button, Card, functionLook, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { ReportButton } from "@/features/incidents/report-button";

import { lateWords } from "./live.format";
import { LiveNow } from "./live-now";
import { whoseCue } from "./run-of-show.format";
import { useIsTheirs } from "./use-is-theirs";
import type { LivePresses } from "./use-live-presses";
import type { RunOfShowPermissions } from "./use-run-of-show-permissions";

/** How many of what is to come stand under the moment that is seen to; the sheet has them all. */
const NEXT_SHOWN = 3;

export interface LivePanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly entry: FunctionRunOfShow;
  readonly may: RunOfShowPermissions;
  readonly now: Date;
  readonly presses: LivePresses;
  readonly onSkip: (cue: Cue) => void;
}

interface ClockProps extends Pick<LivePanelProps, "entry" | "now"> {
  readonly minutesLate: number;
}

/** The function's name and place, the time and how the evening keeps to its plan. */
function Clock({ entry, now, minutesLate }: ClockProps) {
  const { name, venue } = entry.function;
  return (
    <>
      <Row gap={3} justify="between" align="start">
        <Stack className="flex-1">
          <Text variant="heading" accessibilityRole="header">
            {name}
          </Text>
          {venue ? <Text weight="bold">{venue}</Text> : null}
        </Stack>
        <StatusChip label="Live" tone="danger" icon="activity" />
      </Row>
      <Row gap={3.5} align="center">
        <Text variant="stat" className="text-6xl" testID="live-clock">
          {indiaClock(now)}
        </Text>
        <Stack>
          <Text weight="extrabold" testID="live-standing">
            {lateWords(minutesLate)}
          </Text>
          <Text>India time</Text>
        </Stack>
      </Row>
    </>
  );
}
interface AlsoOnProps {
  readonly cues: readonly Cue[];
  readonly mayMove: (cue: Cue) => boolean;
  readonly presses: LivePresses;
}

/** What goes on beside the moment that is seen to, each to be ended where it stands. */
function AlsoOn({ cues, mayMove, presses }: AlsoOnProps) {
  return cues.map((cue) => (
    <Row key={cue.id} gap={3} align="center" className="min-h-12" testID={`live-on-${cue.id}`}>
      <Text variant="heading" className="w-16 text-xl tabular-nums">
        {indiaClock(cue.startsAt)}
      </Text>
      <Stack className="min-w-0 flex-1">
        <Text weight="extrabold">{cue.title}</Text>
        <Text>Still on</Text>
      </Stack>
      {mayMove(cue) ? (
        <Button
          size="sm"
          variant="secondary"
          disabled={presses.isBusy}
          onPress={() => presses.move(cue, "done")}
          accessibilityLabel={`${cue.title}, mark done`}
          testID={`live-on-${cue.id}-done`}
        >
          Done
        </Button>
      ) : null}
    </Row>
  ));
}

const Coming = ({ cues }: { readonly cues: readonly Cue[] }) =>
  cues.slice(0, NEXT_SHOWN).map((cue) => {
    const who = whoseCue(cue);
    return (
      <Row key={cue.id} gap={3} align="center" className="min-h-12" testID={`live-next-${cue.id}`}>
        <Text variant="heading" className="w-16 text-xl tabular-nums">
          {indiaClock(cue.startsAt)}
        </Text>
        <Stack className="min-w-0 flex-1">
          <Text weight="extrabold">{cue.title}</Text>
          {who ? <Text>{who}</Text> : null}
        </Stack>
      </Row>
    );
  });

/**
 * A function while it goes on, in its own colour (Team-Live, TW-73, D-420): the time, what is now with one large press,
 * and what comes next. Everything it says and does works without a signal on a phone that keeps the wedding.
 *
 *   <LivePanel wedding={wedding} entry={entry} may={may} now={now} presses={presses} onSkip={askWhy} />
 */
export function LivePanel({ wedding, entry, may, now, presses, onSkip }: LivePanelProps) {
  const live = liveSheet(entry.cues ?? [], now);
  const isTheirs = useIsTheirs();
  const mayMove = (cue: Cue): boolean => may.canMove(isTheirs(cue));
  return (
    <Card
      tone={functionLook({ key: entry.function.typeKey }).tone}
      className="gap-4 rounded-2xl p-4.5 md:rounded-3xl md:p-6 lg:w-96"
      testID="live-panel"
    >
      <Clock entry={entry} now={now} minutesLate={live.minutesLate} />
      <LiveNow {...{ live, presses, mayMove, isTheirs, onSkip }} canShift={may.canWrite} />
      <AlsoOn cues={live.alsoOn} mayMove={mayMove} presses={presses} />
      <Coming cues={live.coming} />
      <ReportButton wedding={wedding} />
    </Card>
  );
}
