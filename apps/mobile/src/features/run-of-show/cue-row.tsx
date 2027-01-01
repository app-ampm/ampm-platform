import { Pressable, View } from "react-native";

import { indiaClock, type Cue, type DayFunction, type SentCue } from "@ampm/core";
import { cn, focusRingStyles, Icon, pressableRowStyles, Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { DoorButtons, type Door } from "@/features/wedding-day/door-buttons";

import { cueLook, strangeDay, underCue, whoseCue } from "./run-of-show.format";

export interface CueRowProps {
  /** As it stands on the sheet, or as it was sent. */
  readonly cue: SentCue & Partial<Pick<Cue, "status" | "endedAt" | "skipReason">>;
  readonly function: DayFunction;
  readonly now: Date;
  /** Whether the reader is the one who calls it. */
  readonly isTheirs: boolean;
  /** What can be done with it; undefined for a row that is only read. */
  readonly doors?:
    | {
        readonly isOpen: boolean;
        readonly onToggle: () => void;
        readonly buttons: readonly Door[];
      }
    | undefined;
}

/** Over or left out: it steps back behind what is still to come. */
const isBehind = ({ status }: CueRowProps["cue"]): boolean =>
  status === "done" || status === "skipped";

const lookOf = ({ status = "pending", endedAt = null }: CueRowProps["cue"]) =>
  cueLook({ status, endedAt });

/** Who calls it, or called it: the reader first, and the vendor it stands for. */
const whoWords = ({ cue, isTheirs }: Pick<CueRowProps, "cue" | "isTheirs">): string =>
  isTheirs
    ? [cue.status === "done" ? "You called it" : "You call it", cue.vendor?.name]
        .filter(Boolean)
        .join(", ")
    : whoseCue(cue);

const Small = ({ children }: { readonly children: string | null }) =>
  children ? (
    <Text tone="muted" className="text-sm">
      {children}
    </Text>
  ) : null;

function Who({ cue, isTheirs }: Pick<CueRowProps, "cue" | "isTheirs">) {
  const said = whoWords({ cue, isTheirs });
  if (!said) return null;
  // Gold is for what still waits for them.
  const isWaiting = isTheirs && !isBehind(cue);
  return (
    <Text
      weight={isWaiting ? "semibold" : undefined}
      tone={isWaiting ? "accent" : undefined}
      className="text-sm md:text-right"
    >
      {said}
    </Text>
  );
}

/** What happens and who calls it: beside each other from 768 (ATasks), on a phone one under the other (AmTasks). */
function Words({ cue, isTheirs }: Pick<CueRowProps, "cue" | "isTheirs">) {
  const { title, notes, skipReason } = cue;
  const look = lookOf(cue);
  return (
    <View className="min-w-0 flex-1 gap-0.5 md:flex-row md:items-center md:gap-4">
      <View className="min-w-0 gap-0.5 md:flex-1">
        <Text weight="semibold" tone={isBehind(cue) ? "muted" : "primary"} className="text-md">
          {title}
        </Text>
        <Small>{[underCue(cue), notes].filter(Boolean).join(". ")}</Small>
        {skipReason ? <Text className="text-sm">{`Skipped: ${skipReason}`}</Text> : null}
      </View>
      <View className="gap-0.5 md:w-2/5 md:items-end">
        <Who cue={cue} isTheirs={isTheirs} />
        {look ? <StatusMark label={look.label} tone={look.tone} /> : null}
      </View>
    </View>
  );
}

function Moment({ cue, now, function: fn, isTheirs }: CueRowProps) {
  return (
    <>
      <View className="w-16 shrink-0 md:w-20">
        <Text
          variant="heading"
          accessibilityRole="none"
          tone={isBehind(cue) ? "muted" : "accent"}
          className="text-2xl tabular-nums md:text-3xl"
        >
          {indiaClock(cue.startsAt)}
        </Text>
        <Small>{strangeDay(cue, fn, now)}</Small>
      </View>
      <Words cue={cue} isTheirs={isTheirs} />
    </>
  );
}

/** What a screen reader hears of it: "19:40, The couple arrive by boat, until 20:00, Zoya, Done 19:58". */
const labelOf = ({ cue, isTheirs }: CueRowProps): string =>
  [
    indiaClock(cue.startsAt),
    cue.title,
    underCue(cue)?.toLowerCase(),
    whoWords({ cue, isTheirs }),
    cue.notes,
    lookOf(cue)?.label,
    cue.skipReason,
  ]
    .filter(Boolean)
    .join(", ");

const BOX = "min-h-15.5 flex-row items-center gap-4 border-t border-subtle py-2.5";

/**
 * One moment of a run of show (ATasks): when, what happens and who calls it; pressed, it shows what can be done with it.
 *
 *   <CueRow cue={cue} function={fn} now={now} isTheirs={false} doors={{ isOpen, onToggle, buttons }} />
 */
export function CueRow(props: CueRowProps) {
  const { cue, doors } = props;
  const testID = `cue-${cue.id}`;
  if (!doors) {
    return (
      <View accessible accessibilityLabel={labelOf(props)} className={BOX} testID={testID}>
        <Moment {...props} />
      </View>
    );
  }
  const { isOpen, onToggle, buttons } = doors;
  return (
    <View testID={testID}>
      <Pressable
        role="button"
        accessibilityLabel={labelOf(props)}
        aria-expanded={isOpen}
        onPress={onToggle}
        className={cn(BOX, pressableRowStyles, focusRingStyles)}
        testID={`${testID}-open`}
      >
        <Moment {...props} />
        <Icon name={isOpen ? "chevron-up" : "chevron-down"} size="sm" tone="accent" />
      </Pressable>
      {isOpen ? (
        <DoorButtons doors={buttons} testID={testID} className="pb-4 pl-20 md:pl-24" />
      ) : null}
    </View>
  );
}
