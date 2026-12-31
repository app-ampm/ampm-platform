import { View } from "react-native";

import type { LeadView } from "@ampm/core";
import { Card, initialsOf, Row, Text, type PageLink } from "@ampm/ui";

import { LeadNextLines } from "./lead-next-lines";
import { leadCardLabel } from "./lead-signals";
import { isOpenLead, leadAge, leadCardLines } from "./sales.format";

export interface LeadBoardCardProps extends PageLink {
  readonly lead: LeadView;
  /** The time due calls are measured against, in milliseconds: the board reads the clock once. */
  readonly now: number;
  /** The lead to start with, which stands under the board too: one step in, with a gold line. */
  readonly isFirst: boolean;
}

/** Who looks after the lead, by their initials; or, in gold, that an open one has nobody. */
function Owner({ lead }: { readonly lead: LeadView }) {
  if (lead.ownerName) {
    return (
      <Text weight="bold" tone="primary" className="text-xs">
        {initialsOf(lead.ownerName)}
      </Text>
    );
  }
  return (
    <Text
      weight="bold"
      tone={isOpenLead(lead.status) ? "accent" : "muted"}
      className="shrink-0 text-xs"
    >
      No owner
    </Text>
  );
}

/**
 * One lead in a stage's column (ALeads): the name, where, when and how many, what is next or late, and at the foot
 * where they come from, how long ago, and who looks after them.
 *
 *   <LeadBoardCard lead={lead} now={Date.now()} isFirst={false} {...linkTo(lead.id)} />
 */
export function LeadBoardCard({ lead, now, isFirst, ...link }: LeadBoardCardProps) {
  return (
    <Card
      tone="paper"
      padding="none"
      selected={isFirst}
      className="gap-2 px-3 pb-3 pt-3.5"
      {...link}
      accessibilityLabel={leadCardLabel(lead, now)}
      testID={`lead-card-${lead.id}`}
    >
      <Text variant="heading" accessibilityRole="none" numberOfLines={2} className="text-xl">
        {lead.name}
      </Text>
      <View>
        {leadCardLines(lead).map((line) => (
          <Text key={line} tone="primary" className="text-xs">
            {line}
          </Text>
        ))}
      </View>
      <View className="gap-0.5">
        <LeadNextLines lead={lead} now={now} className="text-xs" hasAge />
      </View>
      <Row gap={1} wrap justify="between" align="end">
        <Text tone="muted" className="text-xs">
          {`${lead.source.name}, ${leadAge(lead, now)}`}
        </Text>
        <Owner lead={lead} />
      </Row>
    </Card>
  );
}
