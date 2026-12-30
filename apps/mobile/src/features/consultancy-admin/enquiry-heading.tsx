import type { HotelEnquiryStaffDetailView } from "@ampm/core";
import { Row, Stack, StatusChip, Text, useLayoutAt } from "@ampm/ui";

import { enquiryClientTitle, holderBadge, holderSpoken } from "./consultancy-admin.format";
import { enquiryChip, isWaitingOnAmpm, stayLine } from "./enquiry-signal";

/** The page's title while the enquiry, or the hotel's name, is on its way. */
export const ENQUIRY_FALLBACK_TITLE = "Hotel enquiry";

export const BACK_TO_QUEUE = "Back to enquiries";

type Enquiry = HotelEnquiryStaffDetailView;

/** Where the enquiry stands, gold behind a clock while it waits on AMPM: "Waiting 3 days". */
export function EnquiryChip({ enquiry }: { readonly enquiry: Enquiry }) {
  const { label, tone } = enquiryChip(enquiry, Date.now());
  return (
    <StatusChip
      label={label}
      tone={tone}
      icon={isWaitingOnAmpm(enquiry) ? "clock" : undefined}
      testID="enquiry-chip"
    />
  );
}

export interface EnquiryHeadingProps {
  readonly enquiry: Enquiry;
  readonly isBesideList?: boolean;
}

/**
 * The head of an enquiry (Admin-Enquiries, Team-Enquiry): the hotel, who it is for and when, and who on
 * the team holds it. At a desk the chip stands at its right; on a phone it is over the picture. Beside the list, it heads
 * a part of the list's page.
 */
export function EnquiryHeading({ enquiry, isBesideList = false }: EnquiryHeadingProps) {
  const isWide = useLayoutAt("md");
  // Without the hotel's name (its record gone), what is being planned names the enquiry.
  const title = enquiry.hotelName ?? enquiry.functionsSummary ?? ENQUIRY_FALLBACK_TITLE;
  return (
    <Row gap={4} justify="between" align="start" testID="enquiry-heading">
      <Stack gap={0} className="min-w-0 flex-1">
        <Text
          variant="title"
          accessibilityRole="header"
          aria-level={isBesideList ? 2 : 1}
          className="text-3xl md:text-4xl"
        >
          {title}
        </Text>
        <Text weight="semibold" tone="muted" className="text-sm md:text-base">
          {`For ${enquiryClientTitle(enquiry)}, ${stayLine(enquiry)}`}
        </Text>
        <Text
          weight="semibold"
          tone="muted"
          className="text-sm md:text-base"
          accessibilityLabel={holderSpoken(enquiry)}
          testID="enquiry-heading-holder"
        >
          {enquiry.assignedUserId === null
            ? "Nobody on it yet"
            : `With ${holderBadge(enquiry).label}`}
        </Text>
      </Stack>
      {isWide ? <EnquiryChip enquiry={enquiry} /> : null}
    </Row>
  );
}
