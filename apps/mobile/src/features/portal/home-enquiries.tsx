import { useLayoutAt, Link, ListItem, PhotoPanel, Section } from "@ampm/ui";
import type { HotelEnquiryClientView, HotelView } from "@ampm/core";

import { RowList } from "@/components/row-list";
import { WaitingWords } from "@/components/waiting-words";
import { usePageLink } from "@/navigation/use-page-link";

import { HotelPhoto } from "../hotels/hotel-photo";
import { answerFirst } from "./next-step";
import { useEnquiryStatus } from "./use-enquiry-status";
import type { YourHotels } from "./use-your-hotels";

/** The latest three, what needs their answer first; the rest are a press away. */
const SHOWN = 3;
const PICTURE = "h-13 w-16 rounded md:h-15.5 md:w-21";

interface EnquiryRowProps {
  readonly enquiry: HotelEnquiryClientView;
  /** The hotel, where they kept it: its picture comes with it. */
  readonly hotel: HotelView | undefined;
  readonly now: Date;
}

function EnquiryRow({ enquiry, hotel, now }: EnquiryRowProps) {
  const link = usePageLink();
  const isDesk = useLayoutAt("md");
  const { statusOf, dueWords } = useEnquiryStatus();
  const name = enquiry.hotelName ?? hotel?.name ?? "Your hotel";
  const due = dueWords(enquiry, now);
  const line = due ? "Your proposal is ready" : statusOf(enquiry, now).line;
  const words = due ? <WaitingWords>{due}</WaitingWords> : null;
  return (
    <ListItem
      tone="plain"
      title={name}
      subtitle={line}
      leading={
        hotel ? (
          <HotelPhoto hotel={hotel} className={PICTURE} isSmall />
        ) : (
          <PhotoPanel name={name} isSmall className={PICTURE} />
        )
      }
      trailing={isDesk ? words : null}
      footer={isDesk ? null : words}
      showChevron
      accessibilityLabel={[name, line, due].filter(Boolean).join(". ")}
      {...link(`/portal/requests/${enquiry.id}`)}
      testID={`home-enquiry-${enquiry.id}`}
    />
  );
}

/** What AMPM asked the hotels, on the client's home (AHomeSub): what each said, and by when a proposal needs an answer. */
export function HomeEnquiries({ yours }: { readonly yours: YourHotels }) {
  const now = new Date();
  if (yours.enquiries.length === 0) return null;
  return (
    <Section
      title="Your enquiries"
      trailing={
        <Link
          href="/portal/requests"
          variant="standalone"
          accessibilityLabel="See all your enquiries"
        >
          See all
        </Link>
      }
      testID="home-enquiries"
    >
      <RowList>
        {answerFirst(yours.enquiries, now)
          .slice(0, SHOWN)
          .map((enquiry) => (
            <EnquiryRow
              key={enquiry.id}
              enquiry={enquiry}
              hotel={yours.saved.find(({ hotel }) => hotel.id === enquiry.hotelId)?.hotel}
              now={now}
            />
          ))}
      </RowList>
    </Section>
  );
}
