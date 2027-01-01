import { formatDayRange, type ConversationContextView } from "@ampm/core";
import { ListItem, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { staffEnquiryBadge } from "@/features/consultancy-admin/consultancy-admin.format";
import { usePageLink } from "@/navigation/use-page-link";

/** The client's latest hotel enquiries, each with its dates and where it stands, opening its own page. */
export function ClientEnquiries({
  enquiries,
}: {
  readonly enquiries: ConversationContextView["enquiries"];
}) {
  const link = usePageLink();
  if (enquiries.length === 0) return <Text tone="muted">No hotel enquiries yet.</Text>;
  return (
    <RowList>
      {enquiries.map((enquiry) => (
        <ListItem
          key={enquiry.id}
          tone="plain"
          title={enquiry.hotelName}
          subtitle={`${formatDayRange(enquiry.dateFrom, enquiry.dateTo)}. ${staffEnquiryBadge[enquiry.status].label}`}
          showChevron
          {...link(`/enquiries/${enquiry.id}`)}
          testID={`console-client-enquiry-${enquiry.id}`}
        />
      ))}
    </RowList>
  );
}
