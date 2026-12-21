import { useRouter } from "expo-router";

import { formatDayRange, type ConversationContextView } from "@ampm/core";
import { ListItem, Stack, Text } from "@ampm/ui";

import { staffEnquiryBadge } from "@/features/consultancy-admin/consultancy-admin.format";

/** The client's latest hotel enquiries, each with its dates and where it stands, opening its own page. */
export function ClientEnquiries({
  enquiries,
}: {
  readonly enquiries: ConversationContextView["enquiries"];
}) {
  const router = useRouter();
  if (enquiries.length === 0) return <Text tone="muted">No hotel enquiries yet.</Text>;
  return (
    <Stack gap={0}>
      {enquiries.map((enquiry, index) => (
        <ListItem
          key={enquiry.id}
          tone="plain"
          title={enquiry.hotelName}
          subtitle={`${formatDayRange(enquiry.dateFrom, enquiry.dateTo)}. ${staffEnquiryBadge[enquiry.status].label}`}
          showChevron
          onPress={() => router.push(`/enquiries/${enquiry.id}`)}
          className={index === 0 ? "border-t-0 px-0" : "px-0"}
          testID={`console-client-enquiry-${enquiry.id}`}
        />
      ))}
    </Stack>
  );
}
