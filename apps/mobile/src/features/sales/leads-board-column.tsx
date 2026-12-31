import { useState } from "react";
import { View } from "react-native";

import type { LeadStatus, LeadView } from "@ampm/core";
import { Button, cn, Row, Stack, Text, type PageLink } from "@ampm/ui";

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
  /** The lead to start with: its card and its stage take the gold line. */
  readonly firstId: string | undefined;
  readonly linkTo: (leadId: string) => PageLink;
}

interface ColumnHeadingProps {
  readonly status: LeadStatus;
  readonly count: number;
  /** Whether the lead to start with is at this stage. */
  readonly isFirst: boolean;
}

/** The stage's name, and how many leads it holds, over a rule. */
function ColumnHeading({ status, count, isFirst }: ColumnHeadingProps) {
  return (
    <Row
      gap={2}
      justify="between"
      align="end"
      className={cn("border-b-2 pb-3", isFirst ? "border-brand" : "border-highlight")}
    >
      <Text
        variant="label"
        accessibilityRole="header"
        aria-level={2}
        numberOfLines={2}
        className="flex-1"
      >
        {statusLabel(status)}
      </Text>
      <Text
        weight="semibold"
        tone="muted"
        accessibilityLabel={leadCount(count)}
        className="text-sm"
      >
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
      variant="link"
      size="sm"
      onPress={onPress}
      accessibilityLabel={`Show ${more} more in ${statusLabel(status)}`}
      testID={`leads-more-${status}`}
    >
      {`${more} more`}
    </Button>
  );
}

/** One stage of the board (ALeads): its name and count over a rule, its first leads as cards and the rest behind "3 more". */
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
  const isFirst = leads.some(({ id }) => id === firstId);
  return (
    <View
      // w-0: on the web a sideways scroller sizes its row by each column's widest content; a zero width
      // makes the floor a column's whole claim, so the columns share the board instead.
      className={cn("w-0 flex-1 basis-0 gap-2.5", floor)}
      testID={`leads-column-${status}`}
    >
      <ColumnHeading status={status} count={leads.length} isFirst={isFirst} />
      <Stack gap={2.5}>
        {leads.length === 0 ? (
          <Text tone="muted" className="text-sm">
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
    </View>
  );
}
