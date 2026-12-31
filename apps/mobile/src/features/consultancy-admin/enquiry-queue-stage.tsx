import type { ReactNode } from "react";
import { View } from "react-native";

import { Button, cn, Grid, Row, Stack, Text, type PageLink } from "@ampm/ui";

import { STAGE_LABEL } from "./enquiry-next-step";
import { EnquiryQueueCard } from "./enquiry-queue-card";
import type { QueueStagePart } from "./queue-stages";

export interface EnquiryQueueStageProps {
  readonly part: QueueStagePart;
  readonly now: number;
  readonly linkTo: (enquiryId: string) => PageLink;
  /** Shows the whole stage: under it while it holds more than the list does. */
  readonly onOpenStage?: (() => void) | undefined;
  /** Beside the other stages at a desk, its cards one under another. */
  readonly isColumn: boolean;
}

const requestCount = (count: number): string => (count === 1 ? "1 request" : `${count} requests`);

/** The stage's name and how many requests it holds, under a gold line; a quiet one while it holds none. */
function StageHeading({ part: { stage, count } }: Pick<EnquiryQueueStageProps, "part">) {
  return (
    <Row
      gap={2}
      justify="between"
      align="end"
      className={cn("border-t-2 pt-3", count > 0 ? "border-brand" : "border-subtle")}
    >
      <Text
        variant="label"
        tone={count > 0 ? "primary" : "muted"}
        accessibilityRole="header"
        aria-level={2}
        className="min-w-0 flex-1 text-md"
      >
        {STAGE_LABEL[stage]}
      </Text>
      <Text tone="muted" weight="semibold" accessibilityLabel={requestCount(count)}>
        {String(count)}
      </Text>
    </Row>
  );
}

/** The stage's cards: one under another in a column, side by side where the stage has the page's width. */
function StageCards({ children, isColumn }: { children: ReactNode; isColumn: boolean }) {
  if (isColumn)
    return (
      <Stack gap={2.5} role="list">
        {children}
      </Stack>
    );
  return (
    <Grid role="list" columns={{ md: 2, lg: 4 }} gap={2.5} narrowest={224}>
      {children}
    </Grid>
  );
}

interface MoreButtonProps {
  readonly stage: QueueStagePart["stage"];
  readonly more: number;
  readonly onPress: () => void;
}

/** How many more the stage holds than the page was handed, and the way to them. */
function MoreButton({ stage, more, onPress }: MoreButtonProps) {
  return (
    <Button
      variant="link"
      size="sm"
      onPress={onPress}
      accessibilityLabel={`Show ${more} more: ${STAGE_LABEL[stage]}`}
      className="self-start"
      testID={`enquiry-queue-more-${stage}`}
    >
      {`${more} more`}
    </Button>
  );
}

/**
 * One stage of the queue (ARequestQueue): a column at a desk, a part of the list on a phone. Its cards stand in the
 * API's order, the longest wait first.
 *
 *   <EnquiryQueueStage part={part} now={Date.now()} linkTo={linkTo} isColumn />
 */
export function EnquiryQueueStage({
  part,
  now,
  linkTo,
  onOpenStage,
  isColumn,
}: EnquiryQueueStageProps) {
  const { stage, enquiries, count } = part;
  const more = count - enquiries.length;
  return (
    <View className="gap-3" testID={`enquiry-queue-${stage}`}>
      <StageHeading part={part} />
      {count === 0 ? (
        <Text tone="muted" className="text-sm">
          Nothing here
        </Text>
      ) : null}
      {enquiries.length > 0 ? (
        <StageCards isColumn={isColumn}>
          {enquiries.map((enquiry) => (
            <View key={enquiry.id} role="listitem">
              <EnquiryQueueCard enquiry={enquiry} now={now} {...linkTo(enquiry.id)} />
            </View>
          ))}
        </StageCards>
      ) : null}
      {more > 0 && onOpenStage ? (
        <MoreButton stage={stage} more={more} onPress={onOpenStage} />
      ) : null}
    </View>
  );
}
