import { View } from "react-native";

import { formatMoment, type HotelEnquiryStaffDetailView } from "@ampm/core";
import { Text } from "@ampm/ui";

export interface EnquiryQuestionProps {
  readonly enquiry: Pick<HotelEnquiryStaffDetailView, "notesClient" | "submittedAt" | "createdAt">;
  /** Who asked: "Ananya". */
  readonly from: string;
}

/**
 * What the client asked, in their own words, with who asked and when (Admin-Enquiries, Team-Enquiry).
 * It is what they wrote, so it never stands in the internal panel beside it.
 */
export function EnquiryQuestion({ enquiry, from }: EnquiryQuestionProps) {
  return (
    <View
      className="grow gap-1.5 rounded-lg rounded-tl-xs bg-surface-elevated px-4.5 py-4 md:bg-surface md:px-5"
      testID="enquiry-client-note"
    >
      {enquiry.notesClient ? (
        <Text weight="semibold" tone="primary" className="md:text-lg">
          {enquiry.notesClient}
        </Text>
      ) : (
        <Text tone="muted">They left no note with it.</Text>
      )}
      <Text weight="medium" tone="muted" className="text-sm">
        {`${from}, ${formatMoment(enquiry.submittedAt ?? enquiry.createdAt)}`}
      </Text>
    </View>
  );
}
