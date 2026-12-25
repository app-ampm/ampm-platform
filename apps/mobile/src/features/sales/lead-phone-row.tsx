import { Linking, Pressable, View } from "react-native";

import type { LeadView } from "@ampm/core";
import {
  ArchImage,
  Button,
  cn,
  focusRingStyles,
  pagePress,
  pressableRowStyles,
  sceneFor,
  Text,
  useToast,
  type PageLink,
} from "@ampm/ui";

import { telUrl } from "@/lib/contact-links";

import { leadPlace } from "./lead-order";
import { leadCardLabel, leadSignals } from "./lead-signals";
import { statusLabel } from "./sales.format";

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
      variant="here"
      size="sm"
      icon="phone"
      accessibilityLabel={`Call ${lead.name}`}
      onPress={call}
      testID={`lead-${lead.id}-call`}
    />
  );
}

/** Where, when and with whom: "Goa, Nov 2027, with Sonal". */
const underName = (lead: LeadView): string =>
  lead.ownerName ? `${leadPlace(lead)}, with ${lead.ownerName}` : leadPlace(lead);

function LeadWords({ lead, now }: { readonly lead: LeadView; readonly now: number }) {
  const [next] = leadSignals(lead, now);
  return (
    <View className="min-w-0 flex-1 gap-0.5">
      <Text weight="extrabold">{lead.name}</Text>
      <Text tone="muted" className="text-sm">
        {underName(lead)}
      </Text>
      {next ? (
        <Text weight="bold" className={cn("text-sm", next.isAlert && "text-alert")}>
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
  readonly isFirst: boolean;
}

/**
 * One lead as a row on a phone, in the team's new look: the place in an arch, who, where and with whom, and what is
 * next. The words open the lead.
 *
 *   <LeadPhoneRow lead={lead} now={now} link={linkTo(lead.id)} ends="call" isFirst={index === 0} />
 */
export function LeadPhoneRow({ lead, now, link, ends, isFirst }: LeadPhoneRowProps) {
  return (
    <View className={cn("flex-row items-center gap-3 py-3", !isFirst && "border-t border-subtle")}>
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
        <ArchImage
          scene={sceneFor(lead.destinationText, lead.id)}
          width={46}
          height={52}
          behind="surface"
        />
        <LeadWords lead={lead} now={now} />
        {ends === "stage" ? (
          <Text weight="semibold" tone="muted" className="text-sm">
            {statusLabel(lead.status)}
          </Text>
        ) : null}
      </Pressable>
      {ends === "call" ? <CallButton lead={lead} /> : null}
    </View>
  );
}
