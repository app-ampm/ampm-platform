import { View } from "react-native";

import { useStaffHotel } from "@ampm/api-client";
import { formatDayRange, type HotelEnquiryStaffDetailView } from "@ampm/core";
import { Button, Icon, Row, ScreenHeader, Stack, Text } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

import { CallHotelButton, hotelPhone } from "./call-hotel-button";
import { enquiryClientTitle, holderBadge, holderSpoken } from "./consultancy-admin.format";
import { enquiryChip, isWaitingOnAmpm } from "./enquiry-signal";
import { clientPreviewHref } from "./queue-filter";
import { useEnquiryClient } from "./use-enquiry-client";

/** The page's title while the request is not there, and what stands for a hotel without its name. */
export const ENQUIRY_FALLBACK_TITLE = "Hotel enquiry";

type Enquiry = HotelEnquiryStaffDetailView;

/** The list or the page the request was opened from, and what the way back is called. */
export interface WayBack {
  readonly onPress: () => void;
  readonly label: string;
}

/** Where the request stands, in gold behind a sign while it waits on AMPM: "Waiting 3 days". */
function StandingWords({ enquiry }: { readonly enquiry: Enquiry }) {
  const { label } = enquiryChip(enquiry, Date.now());
  const isOurs = isWaitingOnAmpm(enquiry);
  return (
    <Row gap={1.5} testID="enquiry-chip">
      {isOurs ? <Icon name="alert-circle" size="sm" tone="accent" /> : null}
      <Text weight="semibold" tone={isOurs ? "accent" : "primary"} className="text-sm">
        {label}
      </Text>
    </Row>
  );
}

/** The client's own page of this request (D-236), as they would read it now, and the hotel a call away. */
function HeadingActions({ enquiry }: { readonly enquiry: Enquiry }) {
  const link = usePageLink();
  const { callName } = useEnquiryClient(enquiry);
  const phone = hotelPhone(useStaffHotel(enquiry.hotelId).data);
  return (
    <>
      {phone ? <CallHotelButton phone={phone} /> : null}
      <Button
        variant="secondary"
        {...link(clientPreviewHref(enquiry.id))}
        testID="enquiry-preview-as-client"
      >
        {`See it as ${callName}`}
      </Button>
    </>
  );
}

export interface EnquiryHeadingProps {
  readonly enquiry: Enquiry;
  readonly back: WayBack;
}

/**
 * The head of a request (ARequestTeam): who asked, for which hotel and when, where it stands and who on the team holds
 * it; at the right the client's own view of it, and a call to the hotel.
 */
export function EnquiryHeading({ enquiry, back }: EnquiryHeadingProps) {
  const hotel = enquiry.hotelName ?? ENQUIRY_FALLBACK_TITLE;
  return (
    <Stack gap={3} testID="enquiry-heading">
      <ScreenHeader
        title={enquiryClientTitle(enquiry)}
        subtitle={`${hotel}, ${formatDayRange(enquiry.dateFrom, enquiry.dateTo)}`}
        onBack={back.onPress}
        backLabel={back.label}
        actions={<HeadingActions enquiry={enquiry} />}
      />
      <Row gap={4} wrap>
        <StandingWords enquiry={enquiry} />
        <View className="min-w-0 shrink">
          <Text
            tone="muted"
            className="text-sm"
            accessibilityLabel={holderSpoken(enquiry)}
            testID="enquiry-heading-holder"
          >
            {enquiry.assignedUserId === null
              ? "Nobody on it yet"
              : `With ${holderBadge(enquiry).label}`}
          </Text>
        </View>
      </Row>
    </Stack>
  );
}
