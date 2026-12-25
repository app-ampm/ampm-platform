import { View } from "react-native";

import { useStaffHotel, useStaffProposals } from "@ampm/api-client";
import type { HotelEnquiryStaffDetailView, HotelProposalInternalView } from "@ampm/core";
import { Button, Row, Stack, Text, useLayoutAt } from "@ampm/ui";

import { CallHotelButton, hotelPhone } from "./call-hotel-button";
import { newestVersion } from "./consultancy-admin.format";
import { ReviseProposalButton } from "./revise-proposal-button";
import { SendProposalButton } from "./send-proposal-button";
import { useProposalAccess, type ProposalAccess } from "./use-record-access";

export interface EnquiryActionsProps {
  readonly enquiry: HotelEnquiryStaffDetailView;
  /** What the buttons call the client: "Ananya". */
  readonly callName: string;
  /** Opens the team's note to write; left out for a reader who may not, and while it is open. */
  readonly onNote: (() => void) | undefined;
}

/**
 * What to do with the enquiry, under its proposal (Admin-Enquiries): send the draft, or revise the
 * version the client has, write the team's note, call the hotel. Nothing where none of them applies, or
 * the reader may do none.
 */
export function EnquiryActions({ enquiry, callName, onNote }: EnquiryActionsProps) {
  const isWide = useLayoutAt("md");
  const phone = hotelPhone(useStaffHotel(enquiry.hotelId).data);
  const proposal = newestVersion(useStaffProposals(enquiry.id).data?.items ?? []);
  const access = useProposalAccess();
  const lead = proposal && hasStep(proposal, access) ? proposal : null;
  const size = isWide ? "lg" : "md";
  if (!lead && !onNote && !phone) return null;
  return (
    <View className="gap-2.5 md:flex-row md:flex-wrap">
      {lead ? <ProposalLead proposal={lead} enquiry={enquiry} callName={callName} /> : null}
      {onNote || phone ? (
        <Row gap={2.5} wrap className="md:grow">
          {onNote ? (
            <Button variant="secondary" size={size} icon="edit" className="grow" onPress={onNote}>
              {enquiry.notesInternal ? "Edit the team note" : "Add a team note"}
            </Button>
          ) : null}
          {phone ? <CallHotelButton phone={phone} size={size} className="grow" /> : null}
        </Row>
      ) : null}
    </View>
  );
}

/** Not decided on, nor replaced: a draft waits to be sent, a sent one can be revised, by who may. */
function hasStep(
  { status }: HotelProposalInternalView,
  { canSend, canCreate }: ProposalAccess,
): boolean {
  if (status === "draft") return canSend;
  return canCreate && (status === "shared" || status === "revision_requested");
}

interface LeadProps {
  readonly proposal: HotelProposalInternalView;
  readonly enquiry: Pick<HotelEnquiryStaffDetailView, "id" | "projectId">;
  readonly callName: string;
}

/** The one thing the newest version needs: a draft is sent, a sent one is revised. */
function ProposalLead({ proposal, enquiry, callName }: LeadProps) {
  const isWide = useLayoutAt("md");
  if (proposal.status !== "draft")
    return <ReviseProposalButton proposal={proposal} enquiryId={enquiry.id} className="md:grow" />;
  return (
    <Stack gap={2} className="md:grow">
      <SendProposalButton
        proposal={proposal}
        enquiryId={enquiry.id}
        projectId={enquiry.projectId}
        callName={callName}
        className="self-stretch"
      />
      {!isWide && proposal.internalTotal ? (
        <Text weight="semibold" tone="muted" align="center" className="text-sm">
          Our cost never leaves this screen.
        </Text>
      ) : null}
    </Stack>
  );
}
