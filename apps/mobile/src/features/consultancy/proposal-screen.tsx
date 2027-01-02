import type { Href } from "expo-router";

import { useHotelEnquiry, useHotelProposal, useHotelProposals } from "@ampm/api-client";
import {
  clientAmount,
  formatAmount,
  formatNearDay,
  type HotelProposalClientView,
} from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader } from "@ampm/ui";

import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { EnquiryDetailLoading } from "./enquiry-detail-loading";
import { stayLine } from "./enquiry.format";
import { OldVersionPage } from "./old-version-page";
import { ProposalPage } from "./proposal-page";
import { taxNote } from "./proposal-page.format";
import { versionTitle } from "./proposal.format";
import { enquiryHotelName } from "./use-enquiry-hotel";
import { useIsReadOnly } from "./use-is-read-only";

interface ProposalProps {
  readonly proposal: HotelProposalClientView;
}

/** The proposal's enquiry, or every enquiry until it is known. */
function enquiryHref(proposal: HotelProposalClientView | undefined): Href {
  return proposal
    ? { pathname: "/portal/requests/[id]", params: { id: proposal.enquiryId } }
    : "/portal/requests";
}

/** Under a replaced version's name: "₹1,09,31,756 with taxes and service. Sent on 4 January." */
function oldLine({ clientTotal, lines, sharedAt }: HotelProposalClientView): string {
  const total = formatAmount(clientAmount(clientTotal.minor, clientTotal.currency));
  const price = [total, taxNote(lines)?.toLowerCase()].filter(Boolean).join(" ");
  return sharedAt ? `${price}. Sent on ${formatNearDay(sharedAt, new Date())}.` : `${price}.`;
}

function ProposalHeader({ proposal }: { readonly proposal: HotelProposalClientView | undefined }) {
  const back = useBackTo(enquiryHref(proposal));
  const enquiry = useHotelEnquiry(proposal?.enquiryId ?? "").data;
  const stay = enquiry ? stayLine(enquiry) : undefined;
  return (
    <ScreenHeader
      size="display"
      title={proposal ? versionTitle(proposal.versionNumber) : "Your proposal"}
      subtitle={proposal?.status === "superseded" ? oldLine(proposal) : stay}
      onBack={back}
      backLabel={enquiryHotelName(enquiry)}
    />
  );
}

function ProposalBody({ proposal }: ProposalProps) {
  const versions = useHotelProposals(proposal.enquiryId).data?.items ?? [];
  const enquiry = useHotelEnquiry(proposal.enquiryId).data;
  const stop = useWeddingStops()(enquiry?.projectId);
  const isReadOnly = useIsReadOnly() || stop !== null;
  const Page = proposal.status === "superseded" ? OldVersionPage : ProposalPage;
  return (
    <Page
      header={<ProposalHeader proposal={proposal} />}
      proposal={proposal}
      versions={versions}
      enquiry={enquiry}
      isReadOnly={isReadOnly}
      stop={stop}
    />
  );
}

/**
 * CP-10: one version of a hotel's proposal in full: its price and what of, the client's answer, its document, the
 * comments with AMPM, and the other versions; or, for a replaced one, what it said (AOldVersion). Client amounts only;
 * the internal total never reaches this screen.
 */
export function ProposalScreen({ proposalId }: { readonly proposalId: string }) {
  const proposal = useHotelProposal(proposalId);
  const goToSignIn = useGoToSignIn();
  if (proposal.data)
    return (
      <KeepState key={proposal.data.id}>
        <ProposalBody proposal={proposal.data} />
      </KeepState>
    );
  return (
    <Screen width="wide" header={<ProposalHeader proposal={undefined} />}>
      {proposal.isError ? (
        <QueryErrorState
          error={proposal.error}
          onRetry={() => void proposal.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to read this proposal" }}
          notFound={{ title: "We can’t find this proposal" }}
        />
      ) : (
        <EnquiryDetailLoading />
      )}
    </Screen>
  );
}
