import { Pressable, View } from "react-native";

import type { LeadView } from "@ampm/core";
import {
  Photo,
  Card,
  cn,
  focusRingStyles,
  Row,
  placePhoto,
  Text,
  type PageLink,
  pagePress,
  pressableRowStyles,
} from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";

import { leadCardLabel } from "./lead-signals";
import { LeadSignalLines } from "./lead-signal-lines";
import { leadPlan } from "./sales.format";

export interface LeadPhoneCardProps {
  readonly lead: LeadView;
  readonly now: number;
  /** The first of its stage: on paper, its Call in gold. */
  readonly isFirst: boolean;
  /** Call and WhatsApp under the lead; off for the next stage's, which only show who comes after. */
  readonly hasButtons?: boolean | undefined;
  /** Inside a card that holds others too, so it draws none of its own; its Call is midnight then. */
  readonly isBare?: boolean | undefined;
  /** The lead's page, which its words open. */
  readonly link: PageLink;
}

/** The place's photograph, then who, their plans and what is next. */
function Summary({ lead, now }: Pick<LeadPhoneCardProps, "lead" | "now">) {
  return (
    <>
      <Photo name={placePhoto(lead.destinationText)} className="h-16.5 w-14 shrink-0 rounded" />
      <View className="min-w-0 flex-1 gap-0.5">
        <Text variant="heading" accessibilityRole="none" className="text-xl">
          {lead.name}
        </Text>
        <Text tone="muted" className="text-sm">
          {leadPlan(lead)}
        </Text>
        <LeadSignalLines lead={lead} now={now} />
      </View>
    </>
  );
}

/**
 * One lead on a phone (Team-Leads): the place's photograph, the name, where, when and how many, what is
 * next, and the buttons to reach them. The words open the lead.
 *
 *   <LeadPhoneCard lead={lead} now={Date.now()} isFirst link={linkTo(lead.id)} />
 */
export function LeadPhoneCard({
  lead,
  now,
  isFirst,
  hasButtons = true,
  isBare = false,
  link,
}: LeadPhoneCardProps) {
  const content = (
    <>
      <Pressable
        accessibilityLabel={leadCardLabel(lead, now)}
        {...pagePress(link)}
        className={cn("flex-row items-center gap-3 rounded", pressableRowStyles, focusRingStyles)}
        testID={`lead-row-${lead.id}`}
      >
        <Summary lead={lead} now={now} />
      </Pressable>
      {hasButtons && (lead.phone || lead.email) ? (
        <Row gap={2}>
          <ContactButtons
            name={lead.name}
            phone={lead.phone}
            email={lead.email}
            variants={[isBare ? "ink" : isFirst ? "primary" : "secondary", "secondary"]}
            size="sm"
            isShared
            testID={`lead-${lead.id}`}
          />
        </Row>
      ) : null}
    </>
  );
  if (isBare) return <View className="gap-3 py-3.5">{content}</View>;
  return (
    <Card tone={isFirst ? "paper" : "night"} padding="none" className="gap-3 p-3.5">
      {content}
    </Card>
  );
}
