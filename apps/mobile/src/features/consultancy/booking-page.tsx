import { useBookingMilestones, useHotelEnquiries } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { Card, Link, Screen, ScreenHeader, Text, useLayoutAt } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { PageColumns } from "@/components/page-columns";
import { AskAmpmButton } from "@/features/chat/ask-ampm-button";
import { useBackTo } from "@/navigation/use-back-to";

import { useAcceptedProposal, YourPapers } from "./accepted-proposal";
import { bookingLine, leftToDo, stillAsking } from "./booking.format";
import { BookingStepsSection } from "./booking-steps-section";
import { EnquiryAbout } from "./enquiry-about";
import { EnquiryActivity } from "./enquiry-activity";
import { EnquiryAgreement } from "./enquiry-agreement";
import type { EnquiryPageProps } from "./enquiry-page.types";
import { ReadOnlyNote } from "./read-only-note";
import { enquiryHotelName } from "./use-enquiry-hotel";
import { useProposalAnswering } from "./use-proposal-answering";
import { VisitsSection } from "./visits-section";

interface BookingProps {
  readonly enquiry: HotelEnquiryClientDetailView;
}

function BookingHeader({ enquiry }: BookingProps) {
  const back = useBackTo("/portal/requests");
  const isDesk = useLayoutAt("lg");
  const proposal = useAcceptedProposal(enquiry.id);
  const { answeredBy } = useProposalAnswering({ id: proposal?.id ?? "", enquiryId: enquiry.id });
  const yes = { who: answeredBy, decidedAt: proposal?.decidedAt };
  return (
    <ScreenHeader
      size="hero"
      title={enquiryHotelName(enquiry)}
      subtitle={bookingLine(enquiry, yes, new Date())}
      onBack={back}
      backLabel="My enquiries"
      actions={
        isDesk ? (
          <AskAmpmButton about={{ enquiryId: enquiry.id }} label="Ask AMPM something" />
        ) : null
      }
    />
  );
}

/** The family's next step on the page's ivory card, or that there is none for now. */
function NextForYou({ enquiry }: BookingProps) {
  const milestones = useBookingMilestones(enquiry.id);
  const [next] = leftToDo(milestones.data?.items ?? [], new Date());
  if (!milestones.data || milestones.data.items.length === 0) return null;
  if (!next)
    return (
      <NotePanel
        icon="check-circle"
        title="Nothing for you to do now"
        text="We tell you when there is something."
      />
    );
  const day = next.day ? `, ${next.day.charAt(0).toLowerCase()}${next.day.slice(1)}` : "";
  return (
    <Card tone="ivory" className="gap-3 p-5 md:px-9 md:py-8" testID="next-for-you">
      <Text weight="semibold" className="text-sm">
        {next.isLate ? `Next for you. Its day has passed${day}` : `Next for you${day}`}
      </Text>
      <Text variant="heading" className="font-display-semibold md:text-5xl">
        {next.title}
      </Text>
      <Text className="text-md">{next.detail}</Text>
      <AskAmpmButton
        about={{ enquiryId: enquiry.id }}
        look="primary"
        label="Ask AMPM about it"
        fullWidth
        className="mt-2"
      />
    </Card>
  );
}

/** The other hotels still being asked for the same nights, each with the way to take it back. */
function StillAsking({ enquiry }: BookingProps) {
  const others = stillAsking(enquiry, useHotelEnquiries().items);
  return others.map((other) => (
    <Card
      key={other.id}
      padding="none"
      tone="flat"
      className="gap-1 border-t border-subtle bg-transparent pt-5"
    >
      <Text variant="subheading" aria-level={2}>
        {`You’re still asking ${enquiryHotelName(other)}`}
      </Text>
      <Text className="text-md">
        It’s for the same nights. If you don’t need it now, take that enquiry back.
      </Text>
      <Link
        href={{ pathname: "/portal/requests/[id]", params: { id: other.id } }}
        variant="standalone"
        accessibilityLabel={`Open your enquiry to ${enquiryHotelName(other)}`}
      >
        Open that enquiry
      </Link>
    </Card>
  ));
}

/**
 * The enquiry once the family has said yes and AMPM books the hotel (ABooking): the booking step by step, beside what
 * is next for them. No amounts but those the API sends (W-14).
 */
export function BookingPage({ enquiry, onEditNote, isReadOnly, stop }: EnquiryPageProps) {
  const isDesk = useLayoutAt("lg");
  return (
    <Screen width="wide" header={<BookingHeader enquiry={enquiry} />}>
      <ReadOnlyNote stop={stop} />
      <PageColumns
        isSideFirst
        main={
          <>
            <BookingStepsSection enquiry={enquiry} />
            <VisitsSection enquiryId={enquiry.id} isReadOnly={isReadOnly} />
            <EnquiryAbout enquiry={enquiry} onEditNote={onEditNote} />
            <EnquiryActivity events={enquiry.events} />
          </>
        }
        side={
          <>
            <NextForYou enquiry={enquiry} />
            <EnquiryAgreement enquiryId={enquiry.id} />
          </>
        }
        foot={
          <>
            <YourPapers enquiryId={enquiry.id} />
            {isReadOnly ? null : <StillAsking enquiry={enquiry} />}
            {isDesk ? null : (
              <AskAmpmButton
                about={{ enquiryId: enquiry.id }}
                label="Ask AMPM something"
                fullWidth
              />
            )}
          </>
        }
      />
    </Screen>
  );
}
