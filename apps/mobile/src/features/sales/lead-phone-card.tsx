import { Pressable, View } from "react-native";

import type { LeadView } from "@ampm/core";
import {
  Card,
  cn,
  focusRingStyles,
  pagePress,
  pressableRowStyles,
  Row,
  Text,
  type PageLink,
} from "@ampm/ui";

import { ContactButtons } from "@/components/contact-buttons";

import { LeadNextLines } from "./lead-next-lines";
import { leadCardLabel } from "./lead-signals";
import { leadPlan } from "./sales.format";

export interface LeadPhoneCardProps {
  readonly lead: LeadView;
  readonly now: number;
  /** The lead's page, which its words open. */
  readonly link: PageLink;
}

/**
 * The lead to start with on a phone (AmLeads), on ivory as nothing else on the page is: the name, where, when and how
 * many, what is next, and the buttons to reach them. The words open the lead.
 *
 *   <LeadPhoneCard lead={lead} now={Date.now()} link={linkTo(lead.id)} />
 */
export function LeadPhoneCard({ lead, now, link }: LeadPhoneCardProps) {
  return (
    <Card tone="ivory" padding="none" className="gap-3.5 p-5">
      <Pressable
        accessibilityLabel={leadCardLabel(lead, now)}
        {...pagePress(link)}
        className={cn("gap-2.5 rounded", pressableRowStyles, focusRingStyles)}
        testID={`lead-row-${lead.id}`}
      >
        <Text variant="heading" accessibilityRole="none" className="font-display-semibold text-4xl">
          {lead.name}
        </Text>
        <Text className="text-sm">{leadPlan(lead)}</Text>
        <View className="border-t border-subtle pt-3">
          <LeadNextLines lead={lead} now={now} />
        </View>
      </Pressable>
      {lead.phone || lead.email ? (
        <Row gap={2.5} wrap>
          <ContactButtons
            name={lead.name}
            phone={lead.phone}
            email={lead.email}
            variants={["primary", "secondary"]}
            testID={`lead-${lead.id}`}
          />
        </Row>
      ) : null}
    </Card>
  );
}
