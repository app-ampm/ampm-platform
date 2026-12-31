import { useShiftCues } from "@ampm/api-client";
import { dayOfWeek, formatNearDay, indiaClock, type Cue, type FunctionRunOfShow } from "@ampm/core";
import { Button, ListItem, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { isGoingOn } from "./live.format";
import { changeLine, leftBehind, sheetNews } from "./run-of-show.format";

/** What is new since the crew's version (TW-73). */
export function NewsCard({ entry }: { readonly entry: FunctionRunOfShow }) {
  const { changes, next } = sheetNews(entry);
  if (changes.length === 0) return null;
  return (
    <Panel title={`New in version ${next}`} testID="run-of-show-news">
      <RowList>
        {changes.map((change) => (
          <ListItem
            key={`${change.kind}-${change.id}`}
            tone="plain"
            title={changeLine(change)}
            titleLines={2}
          />
        ))}
      </RowList>
    </Panel>
  );
}

export interface OverlapsCardProps {
  readonly entry: FunctionRunOfShow;
  /** Open the moment that starts while another is still on; undefined where the reader changes none. */
  readonly onLook: ((cue: Cue) => void) | undefined;
}

/** Moments that run into one another: two at once may be meant, so it is said and nothing is stopped. */
export function OverlapsCard({ entry, onLook }: OverlapsCardProps) {
  const { overlaps } = sheetNews(entry);
  if (overlaps.length === 0) return null;
  return (
    <Panel title="Check this" testID="run-of-show-overlaps">
      <RowList>
        {overlaps.map(({ first, second, from, until }) => (
          <ListItem
            key={`${first.id}-${second.id}`}
            tone="plain"
            title={`${first.title} and ${second.title} overlap`}
            titleLines={2}
            subtitle={`${indiaClock(from)} to ${indiaClock(until)}`}
            trailing={
              onLook ? (
                <Button
                  variant="link"
                  size="sm"
                  accessibilityLabel={`Look at ${second.title}`}
                  onPress={() => onLook(second)}
                  testID={`overlap-${second.id}-look`}
                >
                  Look at it
                </Button>
              ) : undefined
            }
            testID={`overlap-${second.id}`}
          />
        ))}
      </RowList>
    </Panel>
  );
}

export interface LeftBehindProps {
  readonly projectId: string;
  readonly entry: FunctionRunOfShow;
  readonly now: Date;
}

/**
 * The function has another day now and its moments have not: no cue moves by itself, so one press moves them along. While
 * the function goes on, what is now has the ivory card.
 */
export function LeftBehindNote({ projectId, entry, now }: LeftBehindProps) {
  const shift = useShiftCues(projectId);
  const change = useSheetChange(() => undefined);
  const left = leftBehind(entry);
  if (!left) return null;
  const { id, name, functionDate } = entry.function;
  const isPlain = isGoingOn(entry.function);
  const move = (): void => {
    if (shift.isPending) return;
    const given = { functionId: id, shift: { minutes: left.minutes } };
    change(shift, given, () => ({ title: "The moments moved along", tone: "success" }));
  };
  return (
    <Panel
      tone={isPlain ? "paper" : "ivory"}
      title="The moments are on another day"
      testID="run-of-show-left-behind"
    >
      <Text>{`They are on ${dayOfWeek(left.day)}, and the ${name} is on ${dayOfWeek(functionDate)} now.`}</Text>
      <Button
        variant={isPlain ? "secondary" : "ink"}
        size="lg"
        fullWidth
        loading={shift.isPending}
        onPress={move}
        testID="run-of-show-move-along"
      >
        {`Move them to ${formatNearDay(functionDate, now, { day: "written" })}`}
      </Button>
    </Panel>
  );
}
