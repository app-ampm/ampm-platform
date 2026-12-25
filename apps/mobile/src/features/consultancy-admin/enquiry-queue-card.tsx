import { View } from "react-native";

import type { HotelEnquiryStaffView } from "@ampm/core";
import { Card, cn, Icon, PhotoPlaceholder, Row, sceneFor, Text, type PageLink } from "@ampm/ui";

import { enquiryClientTitle, holderBadge } from "./consultancy-admin.format";
import { enquirySignal, queueCardLabel, stayLine } from "./enquiry-signal";

export interface EnquiryQueueCardProps extends PageLink {
  readonly enquiry: HotelEnquiryStaffView;
  /** Where the hotel is, which picks its drawing; null while the places load. */
  readonly place: string | null;
  readonly now: number;
  /** The enquiry open beside the list: on paper. */
  readonly selected?: boolean | undefined;
}

/** Screen readers hear the open card as the current one (selected natively, aria-current on the web). */
const current = (selected: boolean) =>
  selected ? { "aria-current": "true" as const, accessibilityState: { selected: true } } : {};

/** Where it stands, and who holds it. What waits on AMPM has a clock and the accent. */
function Standing({ enquiry, now }: Pick<EnquiryQueueCardProps, "enquiry" | "now">) {
  const { text, isOurs } = enquirySignal(enquiry, now);
  return (
    <Row gap={1.5} align="center" className="pt-0.5">
      {isOurs ? <Icon name="clock" size="xs" tone="accent" /> : null}
      <Text
        weight={isOurs ? "extrabold" : "semibold"}
        tone={isOurs ? "accent" : "muted"}
        numberOfLines={2}
        className="min-w-0 flex-1 text-sm"
      >
        {text}
      </Text>
      <Text
        weight="semibold"
        tone="muted"
        className="shrink-0 text-sm"
        testID="enquiry-card-holder"
      >
        {holderBadge(enquiry).label}
      </Text>
    </Row>
  );
}

/**
 * One enquiry in the list (Admin-Enquiries, and the same card on a phone): the hotel's place in a small
 * drawing, the hotel, who asked and for when, and where it stands with who holds it. The open one is on
 * paper and is read as the current one.
 *
 *   <EnquiryQueueCard enquiry={enquiry} place="Udaipur" now={Date.now()} selected {...linkTo(enquiry.id)} />
 */
export function EnquiryQueueCard({
  enquiry,
  place,
  now,
  selected = false,
  ...link
}: EnquiryQueueCardProps) {
  return (
    <Card
      tone={selected ? "paper" : "night"}
      selected={selected}
      padding="none"
      {...link}
      accessibilityLabel={queueCardLabel(enquiry, now)}
      {...current(selected)}
      className={cn("flex-row items-center gap-3.5 rounded-lg p-2.5 md:rounded-lg")}
      testID={`enquiry-card-${enquiry.id}`}
    >
      <PhotoPlaceholder
        scene={sceneFor(place, enquiry.hotelId)}
        className="h-20 w-16 shrink-0 overflow-hidden rounded-md"
      />
      <View className="min-w-0 flex-1 pr-1">
        <Text weight="extrabold" numberOfLines={1}>
          {enquiry.hotelName ?? "Hotel enquiry"}
        </Text>
        <Text weight="medium" tone="muted" numberOfLines={1} className="text-sm">
          {enquiryClientTitle(enquiry)}
        </Text>
        <Text weight="medium" tone="muted" numberOfLines={1} className="text-sm">
          {stayLine(enquiry)}
        </Text>
        <Standing enquiry={enquiry} now={now} />
      </View>
    </Card>
  );
}
