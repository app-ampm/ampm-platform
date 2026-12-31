import { Pressable, View } from "react-native";
import type { Href } from "expo-router";

import { formatShortDay, type HotelEnquiryClientView } from "@ampm/core";
import {
  Button,
  Card,
  cn,
  focusRingStyles,
  Row,
  StatusChip,
  Stepper,
  Text,
  useLargeText,
  pagePress,
} from "@ampm/ui";

import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import { HotelPhoto } from "../hotels/hotel-photo";
import { isWaitingOnClient } from "../portal/next-step";
import { useEnquiryStatus, type EnquiryStatus } from "../portal/use-enquiry-status";
import { ENQUIRY_STEPS, enquiryStep, type Badge } from "./consultancy.format";
import { enquiryLine } from "./enquiry.format";
import { HotelStandIn } from "./hotel-stand-in";
import { useEnquiryHotel } from "./use-enquiry-hotel";
import { useIsReadOnly } from "./use-is-read-only";

export interface EnquiryCardProps {
  readonly enquiry: HotelEnquiryClientView;
}

interface EnquiryAction {
  readonly label: string;
  readonly href: Href;
}

/**
 * What the client can do about it from the list: finish it, answer it, try again, or look closer, which is
 * all there is while their enquiries can only be read.
 */
function enquiryAction(enquiry: HotelEnquiryClientView, isReadOnly: boolean): EnquiryAction {
  if (enquiry.status === "draft" && !isReadOnly)
    return {
      label: "Finish and send",
      href: { pathname: "/portal/requests/new", params: { draftId: enquiry.id } },
    };
  if (enquiry.outcome === "no_availability" && !isReadOnly)
    return {
      label: "Try other dates",
      href: { pathname: "/portal/requests/new", params: { hotelId: enquiry.hotelId } },
    };
  const isWaiting = isWaitingOnClient(enquiry);
  return {
    label: isWaiting ? "Read the proposal" : "See the details",
    href: `/portal/requests/${enquiry.id}`,
  };
}

/** The one thing to do about it: gold while an answer is due. */
function EnquiryActionButton({ enquiry, name }: EnquiryCardProps & { readonly name: string }) {
  const link = usePageLink();
  const { isDue } = useEnquiryStatus();
  const stop = useWeddingStops()(enquiry.projectId);
  const action = enquiryAction(enquiry, useIsReadOnly() || stop !== null);
  return (
    <Button
      variant={isDue(enquiry, new Date()) ? "primary" : "secondary"}
      {...link(action.href)}
      accessibilityLabel={`${action.label}, ${name}`}
      className="shrink-0 lg:self-center"
      testID={`request-action-${enquiry.id}`}
    >
      {action.label}
    </Button>
  );
}

/** The hotel's name, which opens the enquiry, over what was asked of it. */
function EnquiryName({ enquiry, name }: EnquiryCardProps & { readonly name: string }) {
  const link = usePageLink();
  return (
    <View>
      <Pressable
        {...pagePress(link(`/portal/requests/${enquiry.id}`))}
        className={cn("group self-start rounded-sm", focusRingStyles)}
      >
        <Text
          variant="heading"
          accessibilityRole="header"
          className="text-3xl web:group-hover:text-accent"
        >
          {name}
        </Text>
      </Pressable>
      <Text tone="muted">{enquiryLine(enquiry, new Date())}</Text>
    </View>
  );
}

/** One enquiry at a desk (Portal-Enquiries): the hotel, how far it has come, and what to do about it. */
export function EnquiryPaperCard({ enquiry }: EnquiryCardProps) {
  const { isDesktop } = useWindowClass();
  const { hotel, isReading, name } = useEnquiryHotel(enquiry);
  const { statusOf } = useEnquiryStatus();
  const step = enquiryStep(enquiry);
  const button = <EnquiryActionButton enquiry={enquiry} name={name} />;
  return (
    <Card
      tone="paper"
      className="flex-row items-center gap-6 p-4.5 pr-6.5 md:p-4.5 md:pr-6.5"
      testID={`request-${enquiry.id}`}
    >
      {hotel ? (
        <HotelPhoto hotel={hotel} className="h-36 w-48 shrink-0 rounded-lg" />
      ) : (
        <HotelStandIn isReading={isReading} className="h-36 w-48 shrink-0 rounded-lg" />
      )}
      <View className="min-w-0 flex-1 gap-3">
        <EnquiryName enquiry={enquiry} name={name} />
        {step === null || step < 0 ? null : (
          <Stepper orientation="bars" steps={ENQUIRY_STEPS} current={step} />
        )}
        <Text weight="bold" className="text-lg">
          {statusOf(enquiry, new Date()).line}
        </Text>
        {/* On a tablet held upright the steps need the width a button at the right would take. */}
        {isDesktop ? null : button}
      </View>
      {isDesktop ? button : null}
    </Card>
  );
}

interface RowStanding extends Badge {
  /** The day it last moved, left out where the label has the day that matters. */
  readonly moved: string | null;
}

/** Where a phone's row says it stands: in gold the day it needs their answer by, or its status. */
function rowStanding(
  enquiry: HotelEnquiryClientView,
  { statusOf, dueLine }: EnquiryStatus,
  now: Date,
): RowStanding {
  const due = dueLine(enquiry, now);
  const { chip } = statusOf(enquiry, now);
  return {
    ...chip,
    label: due ?? chip.label,
    moved: due ? null : formatShortDay(enquiry.updatedAt, now),
  };
}

/**
 * One enquiry on a phone (App-Requests' list): the hotel, where it stands, and the day it last moved, or
 * in gold the day it needs their answer by.
 */
export function EnquiryRow({ enquiry }: EnquiryCardProps) {
  const link = usePageLink();
  const { hotel, isReading, name } = useEnquiryHotel(enquiry);
  // Large text runs on instead of being cut: two hotels may share their first word.
  const lines = useLargeText() ? undefined : 1;
  const now = new Date();
  const { moved, ...chip } = rowStanding(enquiry, useEnquiryStatus(), now);
  const line = enquiryLine(enquiry, now);
  const updated = formatShortDay(enquiry.updatedAt, now);
  return (
    <Card
      {...link(`/portal/requests/${enquiry.id}`)}
      accessibilityLabel={`${name}, ${chip.label}, ${line}, updated ${updated}`}
      className="min-h-20 flex-row items-center gap-3 p-2.5 pr-3.5"
      testID={`request-${enquiry.id}`}
    >
      {hotel ? (
        <HotelPhoto hotel={hotel} className="h-16 w-14 shrink-0 rounded" isSmall />
      ) : (
        <HotelStandIn isReading={isReading} className="h-16 w-14 shrink-0 rounded" />
      )}
      <View className="min-w-0 flex-1 gap-1">
        <Text weight="extrabold" numberOfLines={lines}>
          {name}
        </Text>
        <Text variant="bodySmall" tone="muted" numberOfLines={lines}>
          {line}
        </Text>
        <Row gap={2} align="center" wrap>
          <StatusChip {...chip} wraps />
          {moved ? (
            <Text variant="bodySmall" tone="muted">
              {moved}
            </Text>
          ) : null}
        </Row>
      </View>
    </Card>
  );
}
