import { indiaClock, type WeddingToday } from "@ampm/core";
import { Button, Card, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { PartError } from "@/features/day-phone/part-error";
import { MyDuty } from "@/features/roster/my-duty";
import { isGoingOn } from "@/features/run-of-show/live.format";
import { weddingTodayHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import type { HomePart } from "./use-team-home";

export interface WeddingsTodayProps {
  readonly part: HomePart<readonly WeddingToday[]>;
  readonly now: Date;
}

interface OneProps {
  readonly today: WeddingToday;
  readonly now: Date;
}

/** One wedding that is on today, and the way to the page its day is run from. */
function OneToday({ today: { wedding, functions, shifts, call }, now }: OneProps) {
  const link = usePageLink();
  const live = functions.find(isGoingOn);
  return (
    <Card padding="none" className="gap-4 p-5 md:px-8 md:py-7" testID={`today-${wedding.id}`}>
      <Row gap={6} justify="between" align="start" wrap>
        <Stack gap={1} className="min-w-48 flex-1">
          <Text variant="heading" accessibilityRole="header">
            {wedding.name}
          </Text>
          {functions.map(({ id, name, startTime, venue }) => (
            <Text key={id} className="text-md">
              {[name, startTime, venue].filter(Boolean).join(", ")}
            </Text>
          ))}
        </Stack>
        {live ? <StatusChip label="Live" tone="danger" icon="activity" /> : null}
      </Row>
      {call ? (
        <Text weight="semibold" testID={`today-call-${call.id}`}>
          {`You call next: ${call.title}, ${indiaClock(call.startsAt)}`}
        </Text>
      ) : null}
      <MyDuty projectId={wedding.id} {...{ shifts, functions, now }} />
      <Button
        variant="secondary"
        className="self-start"
        {...link(weddingTodayHref(wedding.id))}
        accessibilityLabel={`Open the day of ${wedding.name}`}
        testID={`today-open-${wedding.id}`}
      >
        Open the day
      </Button>
    </Card>
  );
}

/**
 * The weddings that are on today, over everything else of the team's home (TW-01, D-421): their functions, the reader's own
 * shift and the next moment they call. Nothing on any other day.
 *
 *   <WeddingsToday part={home.today} now={now} />
 */
export function WeddingsToday({ part: { data, error, retry }, now }: WeddingsTodayProps) {
  if (error) return <PartError title="What is on today" error={error} onRetry={retry} />;
  return data.map((today) => <OneToday key={today.wedding.id} {...{ today, now }} />);
}
