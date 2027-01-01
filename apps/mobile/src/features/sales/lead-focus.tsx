import { View } from "react-native";

import type { LeadView } from "@ampm/core";
import { Button, Card, Row, Text, useLayoutAt, type PageLink } from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";

import { LeadNextLines } from "./lead-next-lines";
import { leadSignals } from "./lead-signals";
import { leadFacts, leadStanding } from "./sales.format";

export interface LeadFocusProps {
  /** The lead to start with. */
  readonly lead: LeadView;
  readonly now: number;
  readonly link: PageLink;
}

/** Who they are and what they have in mind, with the ways to open and to reach them. */
function Who({ lead, link }: Pick<LeadFocusProps, "lead" | "link">) {
  const facts = [leadFacts(lead), lead.requirements].filter(Boolean);
  return (
    <Card
      tone="ivory"
      padding="none"
      className="grow gap-3 rounded-none p-5 md:p-7 lg:rounded-none"
    >
      <Text
        variant="heading"
        accessibilityRole="header"
        className="font-display-semibold md:text-5xl"
      >
        {lead.name}
      </Text>
      <Text numberOfLines={4} className="text-sm">
        {facts.length > 0 ? facts.join(". ") : "No plans given yet"}
      </Text>
      <View className="grow" />
      <Row gap={2.5} wrap className="pt-3">
        <Button {...link} accessibilityLabel={`Open ${lead.name}`} testID="leads-focus-open">
          Open the lead
        </Button>
        <ContactButtons
          name={lead.name}
          phone={lead.phone}
          email={lead.email}
          testID="leads-focus"
        />
      </Row>
    </Card>
  );
}

/** What is next for them, and who has it. */
function Next({ lead, now }: Pick<LeadFocusProps, "lead" | "now">) {
  const [next] = leadSignals(lead, now);
  return (
    <View className="gap-2.5 p-5 md:p-7">
      <Text variant="label" accessibilityRole="header" aria-level={3}>
        Next step
      </Text>
      {next ? (
        <Text variant="heading" accessibilityRole="none">
          {next.text}
        </Text>
      ) : null}
      <View className="gap-0.5">
        <LeadNextLines lead={lead} now={now} hasAge isRest />
        <Text className="text-sm">
          {`${leadStanding(lead, new Date(now))}, found us through ${lead.source.name}`}
        </Text>
        <Text className="text-sm">
          {lead.ownerName ? `With ${lead.ownerName}` : "Nobody looks after them yet"}
        </Text>
      </View>
    </View>
  );
}

/**
 * The lead to start with, under the board (ALeads): who it is on ivory, with the ways to open and to reach them, and
 * beside it the next step.
 *
 *   <LeadFocus lead={start} now={now} link={linkTo(start.id)} />
 */
export function LeadFocus({ lead, now, link }: LeadFocusProps) {
  const isRow = useLayoutAt("lg");
  return (
    <Card
      padding="none"
      className={isRow ? "flex-row" : undefined}
      accessibilityLabel={`Start with ${lead.name}`}
      role="group"
      testID="leads-focus"
    >
      <View className={isRow ? "flex-1" : undefined}>
        <Who lead={lead} link={link} />
      </View>
      <View className={isRow ? "flex-1" : undefined}>
        <Next lead={lead} now={now} />
      </View>
    </Card>
  );
}
