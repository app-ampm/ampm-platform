import { indiaClock, type WeddingToday } from "@ampm/core";
import { Button, Card, functionLook, Row, Stack, StatusChip, Text } from "@ampm/ui";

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

/** One wedding that is on today, in the colour of the function that goes on, or of the next. */
function OneToday({ today: { wedding, functions, shifts, call }, now }: OneProps) {
  const link = usePageLink();
  const live = functions.find(isGoingOn);
  const inHand = live ?? functions.find(({ endedAt }) => endedAt === null) ?? functions[0];
  return (
    <Card
      tone={inHand ? functionLook({ key: inHand.typeKey }).tone : "night"}
      className="gap-4 rounded-2xl p-4.5 md:rounded-3xl md:p-6"
      testID={`today-${wedding.id}`}
    >
      <Row gap={3} justify="between" align="start">
        <Stack gap={1} className="min-w-0 flex-1">
          <Text variant="heading" accessibilityRole="header" className="text-2xl md:text-3xl">
            {wedding.name}
          </Text>
          {functions.map(({ id, name, startTime, venue }) => (
            <Text key={id} weight="bold">
              {[name, startTime, venue].filter(Boolean).join(", ")}
            </Text>
          ))}
        </Stack>
        {live ? <StatusChip label="Live" tone="danger" icon="activity" /> : null}
      </Row>
      {call ? (
        <Text weight="extrabold" testID={`today-call-${call.id}`}>
          {`You call next: ${call.title}, ${indiaClock(call.startsAt)}`}
        </Text>
      ) : null}
      <MyDuty projectId={wedding.id} {...{ shifts, functions, now }} />
      <Button
        variant="ink"
        icon="activity"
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
