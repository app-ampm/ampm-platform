import { useShiftCues } from "@ampm/api-client";
import { formatShortDay, indiaClock, type Cue, type FunctionRunOfShow } from "@ampm/core";
import { Button, Callout, Icon, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { changeLine, leftBehind, sheetNews } from "./run-of-show.format";

/** What is new since the crew's version (Admin-RunOfShow). */
export function NewsCard({ entry }: { readonly entry: FunctionRunOfShow }) {
  const { changes, next } = sheetNews(entry);
  if (changes.length === 0) return null;
  return (
    <Panel title={`New in version ${next}`} testID="run-of-show-news">
      <Stack>
        {changes.map((change) => (
          <Row
            key={`${change.kind}-${change.id}`}
            gap={3}
            align="center"
            className="min-h-12 border-t border-subtle py-2"
          >
            <Icon name="check-circle" />
            <Text weight="bold" className="flex-1">
              {changeLine(change)}
            </Text>
          </Row>
        ))}
      </Stack>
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
      <Stack>
        {overlaps.map(({ first, second, from, until }) => (
          <Stack
            key={`${first.id}-${second.id}`}
            gap={2}
            className="border-t border-subtle py-3"
            testID={`overlap-${second.id}`}
          >
            <Text weight="bold">{`${first.title} and ${second.title} overlap`}</Text>
            <Text tone="muted">{`${indiaClock(from)} to ${indiaClock(until)}`}</Text>
            {onLook ? (
              <Button
                variant="secondary"
                size="sm"
                onPress={() => onLook(second)}
                testID={`overlap-${second.id}-look`}
              >
                Look at it
              </Button>
            ) : null}
          </Stack>
        ))}
      </Stack>
    </Panel>
  );
}

export interface LeftBehindProps {
  readonly projectId: string;
  readonly entry: FunctionRunOfShow;
  readonly now: Date;
}

/** The function has another day now and its moments have not: no cue moves by itself, so one press moves them along. */
export function LeftBehindNote({ projectId, entry, now }: LeftBehindProps) {
  const shift = useShiftCues(projectId);
  const change = useSheetChange(() => undefined);
  const left = leftBehind(entry);
  if (!left) return null;
  const { id, functionDate } = entry.function;
  const day = (iso: string) => formatShortDay(iso, now, { day: "written" });
  const move = (): void => {
    if (shift.isPending) return;
    const given = { functionId: id, shift: { minutes: left.minutes } };
    change(shift, given, () => ({ title: "The moments moved along", tone: "success" }));
  };
  return (
    <Callout
      kind="warning"
      title={`These moments are on ${day(left.day)}`}
      action={{ label: `Move them to ${day(functionDate)}`, onPress: move }}
      testID="run-of-show-left-behind"
    >
      {`The function is on ${day(functionDate)} now.`}
    </Callout>
  );
}
