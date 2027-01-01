import { Linking, Pressable, View } from "react-native";

import type { LeadView } from "@ampm/core";
import {
  Button,
  cn,
  focusRingStyles,
  pagePress,
  pressableRowStyles,
  Text,
  useToast,
  type PageLink,
} from "@ampm/ui";

import { telUrl } from "@/lib/contact-links";

import { leadCardLabel, leadSignals } from "./lead-signals";
import { leadPlan, statusLabel } from "./sales.format";

/** Rings a lead from its row, for one AMPM has a mobile for. */
function CallButton({ lead }: { readonly lead: LeadView }) {
  const toast = useToast();
  const url = telUrl(lead.phone);
  if (!url) return null;
  const call = (): void => {
    Linking.openURL(url).catch(() =>
      toast.show({ title: "This device can’t open Call", tone: "danger" }),
    );
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="phone"
      accessibilityLabel={`Call ${lead.name}`}
      onPress={call}
      testID={`lead-${lead.id}-call`}
    />
  );
}

/** Where, when, how many and with whom: "Goa, November 2027, 150 guests, with Sonal". */
const underName = (lead: LeadView): string =>
  lead.ownerName ? `${leadPlan(lead)}, with ${lead.ownerName}` : leadPlan(lead);

function LeadWords({ lead, now }: { readonly lead: LeadView; readonly now: number }) {
  const [next] = leadSignals(lead, now);
  return (
    <View className="min-w-0 flex-1 gap-0.5">
      <Text variant="heading" accessibilityRole="none" className="text-2xl">
        {lead.name}
      </Text>
      <Text className="text-sm">{underName(lead)}</Text>
      {next ? (
        <Text
          weight="semibold"
          tone="primary"
          className={cn("text-sm", next.isAlert && "text-alert")}
        >
          {next.text}
        </Text>
      ) : null}
    </View>
  );
}

export interface LeadPhoneRowProps {
  readonly lead: LeadView;
  readonly now: number;
  readonly link: PageLink;
  /** Its end: a button that rings them, or how far they are. */
  readonly ends: "call" | "stage";
}

/**
 * One lead as a row of a list on a phone (AmLeads): who, what they have in mind and with whom, and what is next. The
 * words open the lead.
 *
 *   <RowList><LeadPhoneRow lead={lead} now={now} link={linkTo(lead.id)} ends="call" /></RowList>
 */
export function LeadPhoneRow({ lead, now, link, ends }: LeadPhoneRowProps) {
  return (
    <View className="flex-row items-center gap-3 border-t border-subtle py-3">
      <Pressable
        accessibilityLabel={leadCardLabel(lead, now)}
        {...pagePress(link)}
        className={cn(
          "min-w-0 flex-1 flex-row items-center gap-3 rounded",
          pressableRowStyles,
          focusRingStyles,
        )}
        testID={`lead-row-${lead.id}`}
      >
        <LeadWords lead={lead} now={now} />
        {ends === "stage" ? (
          <Text tone="muted" className="shrink-0 text-sm">
            {statusLabel(lead.status)}
          </Text>
        ) : null}
      </Pressable>
      {ends === "call" ? <CallButton lead={lead} /> : null}
    </View>
  );
}
