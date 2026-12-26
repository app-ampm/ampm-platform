import { Pressable, View } from "react-native";

import { indiaClock, type Cue, type DayFunction, type SentCue } from "@ampm/core";
import { cn, focusRingStyles, pressableRowStyles, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { DoorButtons, type Door } from "@/features/wedding-day/door-buttons";

import { cueLook, strangeDay, whoseCue } from "./run-of-show.format";

/** The four columns of the board on a wide page; on a phone they stand under each other. */
const COLUMNS = {
  when: "w-16 md:w-20",
  words: "min-w-0 flex-1 gap-0.5 md:flex-row md:items-center md:gap-4",
  what: "min-w-0 md:w-2/5",
  who: "md:w-1/5",
  notes: "md:flex-1",
  // On the night every row keeps the room, so that the columns stay under each other.
  standing: "md:w-28 md:items-end",
} as const;

export interface CueHeaderProps {
  /** Whether the rows say where each moment is. */
  readonly isOnTheNight: boolean;
}

/** The names of the columns, over a wide list; a phone's rows say it themselves. */
export function CueHeader({ isOnTheNight }: CueHeaderProps) {
  return (
    <Row gap={4} className="hidden pb-2 md:flex" aria-hidden>
      <Text tone="muted" weight="bold" className={cn("text-sm", COLUMNS.when)}>
        When
      </Text>
      <View className={COLUMNS.words}>
        <Text tone="muted" weight="bold" className={cn("text-sm", COLUMNS.what)}>
          What happens
        </Text>
        <Text tone="muted" weight="bold" className={cn("text-sm", COLUMNS.who)}>
          Who calls it
        </Text>
        <Text tone="muted" weight="bold" className={cn("text-sm", COLUMNS.notes)}>
          Notes
        </Text>
      </View>
      {isOnTheNight ? <View className={COLUMNS.standing} /> : null}
    </Row>
  );
}

export interface CueRowProps {
  /** As it stands on the sheet, or as it was sent. */
  readonly cue: SentCue & Partial<Pick<Cue, "status" | "endedAt" | "skipReason">>;
  readonly function: DayFunction;
  readonly now: Date;
  /** Whether the reader is the one who calls it. */
  readonly isTheirs: boolean;
  /** Whether its function has begun, so that its rows say where each moment is. */
  readonly isOnTheNight?: boolean | undefined;
  /** What can be done with it; undefined for a row that is only read. */
  readonly doors?:
    | {
        readonly isOpen: boolean;
        readonly onToggle: () => void;
        readonly buttons: readonly Door[];
      }
    | undefined;
}

function Words({ cue, isTheirs }: Pick<CueRowProps, "cue" | "isTheirs">) {
  const until = cue.endsAt ? `Until ${indiaClock(cue.endsAt)}` : null;
  const { notes, skipReason } = cue;
  const whose = isTheirs ? cue.vendor?.name : whoseCue(cue);
  return (
    <View className={COLUMNS.words}>
      <View className={COLUMNS.what}>
        <Text weight="extrabold">{cue.title}</Text>
        {until ? (
          <Text tone="muted" className="text-sm">
            {until}
          </Text>
        ) : null}
      </View>
      <View className={COLUMNS.who}>
        {isTheirs ? <Text weight="bold">You call it</Text> : null}
        {whose ? <Text>{whose}</Text> : null}
      </View>
      <View className={COLUMNS.notes}>
        {notes ? <Text tone="muted">{notes}</Text> : null}
        {skipReason ? <Text weight="bold">{`Skipped: ${skipReason}`}</Text> : null}
      </View>
    </View>
  );
}

function Moment(props: CueRowProps) {
  const { cue, now } = props;
  const day = strangeDay(cue, props.function, now);
  const look = cueLook({ status: cue.status ?? "pending", endedAt: cue.endedAt ?? null });
  return (
    <>
      <View className={COLUMNS.when}>
        <Text variant="heading" className="text-xl tabular-nums">
          {indiaClock(cue.startsAt)}
        </Text>
        {day ? <Text className="text-sm text-alert">{day}</Text> : null}
      </View>
      <Words cue={cue} isTheirs={props.isTheirs} />
      {look || props.isOnTheNight ? (
        <View className={COLUMNS.standing}>{look ? <StatusChip size="sm" {...look} /> : null}</View>
      ) : null}
    </>
  );
}

/** What a screen reader hears of it: "19:40, The couple arrive by boat, Zoya". */
const labelOf = (cue: SentCue): string =>
  [indiaClock(cue.startsAt), cue.title, whoseCue(cue), cue.notes].filter(Boolean).join(", ");

const BOX = "min-h-12 flex-row items-center gap-4 border-t border-subtle py-2.5";

/**
 * One moment of a run of show: when, what happens, who calls it and the notes; pressed, it shows what can be done with it.
 *
 *   <CueRow cue={cue} function={fn} now={now} isTheirs={false} doors={{ isOpen, onToggle, buttons }} />
 */
export function CueRow(props: CueRowProps) {
  const { cue, doors } = props;
  const testID = `cue-${cue.id}`;
  if (!doors) {
    return (
      <View accessible accessibilityLabel={labelOf(cue)} className={BOX} testID={testID}>
        <Moment {...props} />
      </View>
    );
  }
  const { isOpen, onToggle, buttons } = doors;
  return (
    <Stack testID={testID}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={labelOf(cue)}
        aria-expanded={isOpen}
        onPress={onToggle}
        className={cn(BOX, pressableRowStyles, focusRingStyles)}
        testID={`${testID}-open`}
      >
        <Moment {...props} />
      </Pressable>
      {isOpen ? (
        <DoorButtons doors={buttons} testID={testID} className="pb-3 pl-20 md:pl-24" />
      ) : null}
    </Stack>
  );
}
