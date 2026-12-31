import { View } from "react-native";

import {
  indiaClock,
  liveSheet,
  type Cue,
  type FunctionRunOfShow,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { Row, Stack, Text } from "@ampm/ui";

import { WaitingWords } from "@/components/waiting-words";
import { ReportButton } from "@/features/incidents/report-button";
import { DayButton } from "@/features/wedding-day/day-button";
import { NowCard } from "@/features/wedding-day/now-card";

import { lateWords, nowWord, whenWords } from "./live.format";
import { LiveNow } from "./live-now";
import { useIsTheirs } from "./use-is-theirs";
import type { LivePresses } from "./use-live-presses";
import type { RunOfShowPermissions } from "./use-run-of-show-permissions";

export interface LivePanelProps {
  readonly wedding: WeddingProjectStaffView;
  readonly entry: FunctionRunOfShow;
  readonly may: RunOfShowPermissions;
  readonly now: Date;
  readonly presses: LivePresses;
  readonly onSkip: (cue: Cue) => void;
  /** The day's own page has it at its top, or at its foot on a phone. */
  readonly hasReport?: boolean | undefined;
  /** More than one function goes on, so the card says which this is. */
  readonly isNamed?: boolean | undefined;
}

/** How the evening keeps to its plan, and what the time is there, for whoever reads it from another country. */
function Standing({ now, minutesLate }: { readonly now: Date; readonly minutesLate: number }) {
  const said = lateWords(minutesLate);
  return (
    <View className="shrink-0 items-end gap-x-2 md:flex-row md:items-center">
      <View testID="live-standing">
        {minutesLate > 0 ? (
          <WaitingWords>{said}</WaitingWords>
        ) : (
          <Text weight="semibold" tone="primary" className="text-sm">
            {said}
          </Text>
        )}
      </View>
      <Row gap={1}>
        <Text className="text-sm tabular-nums" testID="live-clock">
          {indiaClock(now)}
        </Text>
        <Text className="text-sm">in India</Text>
      </Row>
    </View>
  );
}

interface AlsoOnProps {
  readonly cues: readonly Cue[];
  readonly mayMove: (cue: Cue) => boolean;
  readonly presses: LivePresses;
}

/** What goes on beside the moment that is seen to, each to be ended where it stands. */
function AlsoOn({ cues, mayMove, presses }: AlsoOnProps) {
  if (cues.length === 0) return null;
  return (
    <View className="border-b border-subtle">
      {cues.map((cue) => (
        <Row
          key={cue.id}
          gap={4.5}
          align="center"
          className="min-h-15.5 border-t border-subtle py-2"
          testID={`live-on-${cue.id}`}
        >
          <Text weight="semibold" tone="primary" className="w-12 text-md tabular-nums">
            {indiaClock(cue.startedAt ?? cue.startsAt)}
          </Text>
          <Stack className="min-w-0 flex-1">
            <Text weight="semibold" tone="primary" className="text-md">
              {cue.title}
            </Text>
            <Text className="text-sm">Still on</Text>
          </Stack>
          {mayMove(cue) ? (
            <DayButton
              atDesk="sm"
              variant="secondary"
              disabled={presses.isBusy}
              onPress={() => presses.move(cue, "done")}
              accessibilityLabel={`${cue.title}, mark done`}
              testID={`live-on-${cue.id}-done`}
            >
              Done
            </DayButton>
          ) : null}
        </Row>
      ))}
    </View>
  );
}

/**
 * A function while it goes on, on the page's one ivory card (ALive, TW-73, D-420): what is now with one large press, how
 * the evening keeps to its plan, and what follows. Everything it says and does works without a signal on a phone that
 * keeps the wedding.
 *
 *   <LivePanel wedding={wedding} entry={entry} may={may} now={now} presses={presses} onSkip={askWhy} />
 */
export function LivePanel(props: LivePanelProps) {
  const { wedding, entry, may, now, presses, onSkip, hasReport = true, isNamed = false } = props;
  const live = liveSheet(entry.cues ?? [], now);
  const { current } = live;
  const isTheirs = useIsTheirs();
  const mayMove = (cue: Cue): boolean => may.canMove(isTheirs(cue));
  const word = current ? nowWord(live) : "Done";
  return (
    <NowCard
      word={isNamed ? `${entry.function.name}: ${word.toLowerCase()}` : word}
      when={current ? whenWords(current) : undefined}
      standing={<Standing now={now} minutesLate={live.minutesLate} />}
      testID="live-panel"
    >
      <LiveNow {...{ live, now, presses, mayMove, isTheirs, onSkip }} canShift={may.canWrite} />
      <AlsoOn cues={live.alsoOn} mayMove={mayMove} presses={presses} />
      {hasReport ? <ReportButton wedding={wedding} /> : null}
    </NowCard>
  );
}
