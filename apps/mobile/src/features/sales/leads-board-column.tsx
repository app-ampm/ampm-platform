import { useState } from "react";

import type { LeadStatus, LeadView } from "@ampm/core";
import { Button, Card, cn, Row, Stack, Text, type PageLink } from "@ampm/ui";

import { LeadBoardCard } from "./lead-board-card";
import { statusLabel } from "./sales.format";

/** How many leads a column shows before its "more" button. */
const SHOWN = 3;

const leadCount = (count: number): string => (count === 1 ? "1 lead" : `${count} leads`);

export interface LeadsBoardColumnProps {
  readonly status: LeadStatus;
  /** The column's smallest width, past which the board scrolls sideways. */
  readonly floor: string;
  readonly leads: readonly LeadView[];
  readonly now: number;
  /** The lead to start with, in gold wherever it stands. */
  readonly firstId: string | undefined;
  readonly linkTo: (leadId: string) => PageLink;
}

/** The stage's name, and how many leads it holds. */
function ColumnHeading({ status, count }: { readonly status: LeadStatus; readonly count: number }) {
  return (
    <Row gap={2} justify="between" align="start" className="px-1.5 pb-0.5">
      <Text
        weight="extrabold"
        accessibilityRole="header"
        numberOfLines={2}
        className="flex-1 text-lg"
      >
        {statusLabel(status)}
      </Text>
      <Text weight="bold" tone="muted" accessibilityLabel={leadCount(count)}>
        {String(count)}
      </Text>
    </Row>
  );
}

/** Shows the rest of the stage, under the first few. */
function MoreButton({
  status,
  more,
  onPress,
}: {
  readonly status: LeadStatus;
  readonly more: number;
  readonly onPress: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      fullWidth
      onPress={onPress}
      accessibilityLabel={`Show ${more} more in ${statusLabel(status)}`}
      className="border-dashed border-field-edge"
      testID={`leads-more-${status}`}
    >
      {`${more} more`}
    </Button>
  );
}

/**
 * One stage of the board: a night card headed by its name and count, its first leads as cards and the
 * rest behind "3 more".
 */
export function LeadsBoardColumn({
  status,
  floor,
  leads,
  now,
  firstId,
  linkTo,
}: LeadsBoardColumnProps) {
  const [isOpen, setOpen] = useState(false);
  const shown = isOpen ? leads : leads.slice(0, SHOWN);
  const more = leads.length - shown.length;
  return (
    <Card
      padding="none"
      // w-0: on the web a sideways scroller sizes its row by each column's widest content; a zero width
      // makes the floor a column's whole claim, so the columns share the board instead.
      className={cn("w-0 flex-1 basis-0 gap-2.5 px-2.5 pb-3 pt-3.5", floor)}
      testID={`leads-column-${status}`}
    >
      <ColumnHeading status={status} count={leads.length} />
      <Stack gap={2.5}>
        {leads.length === 0 ? (
          <Text tone="muted" className="px-1.5 text-md">
            Nobody here
          </Text>
        ) : null}
        {shown.map((lead) => (
          <LeadBoardCard
            key={lead.id}
            lead={lead}
            now={now}
            isFirst={lead.id === firstId}
            {...linkTo(lead.id)}
          />
        ))}
        {more > 0 ? <MoreButton status={status} more={more} onPress={() => setOpen(true)} /> : null}
      </Stack>
    </Card>
  );
}
