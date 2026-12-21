import { useAssistanceServices } from "@ampm/api-client";
import type { HotelEnquiryClientDetailView } from "@ampm/core";
import { Button, FactList, Text } from "@ampm/ui";

import { serviceNames } from "./assistance-request.form";
import { EnquirySection } from "./enquiry-section";
import { askedFor } from "./enquiry.format";

export interface EnquiryAboutProps {
  readonly enquiry: HotelEnquiryClientDetailView;
  /** Opens the client's note to write; left out for staff previewing the client's view (D-236). */
  readonly onEditNote?: (() => void) | undefined;
}

/**
 * What the client asked for: the stay, the functions, the help and their own note, which they can change
 * while the enquiry is live. A closed one is read-only on the server (`updateOwnNote` returns 409).
 */
export function EnquiryAbout({ enquiry, onEditNote }: EnquiryAboutProps) {
  const services = useAssistanceServices();
  const canEdit = onEditNote !== undefined && enquiry.status !== "closed";
  const help = serviceNames(enquiry.requestedServices, services.data?.items ?? []);
  return (
    <EnquirySection
      title="What you asked for"
      trailing={
        canEdit ? (
          <Button variant="link" size="sm" onPress={onEditNote} testID="enquiry-note-edit">
            {enquiry.notesClient ? "Edit your note" : "Add a note"}
          </Button>
        ) : null
      }
      testID="enquiry-about"
    >
      <>
        <FactList items={askedFor(enquiry, help)} />
        {enquiry.notesClient || !canEdit ? null : (
          <Text tone="muted" className="text-md">
            Anything else we should ask the hotel? Add a note.
          </Text>
        )}
      </>
    </EnquirySection>
  );
}
