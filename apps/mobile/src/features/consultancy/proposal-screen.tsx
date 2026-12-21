import { useRouter } from "expo-router";

import { useHotelProposal, useHotelProposals } from "@ampm/api-client";
import type { HotelProposalClientView } from "@ampm/core";
import { Card, Columns, QueryErrorState, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { KeepState } from "@/lib/kept-state";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useWindowClass } from "@/navigation/use-window-class";

import { EnquiryDetailLoading } from "./enquiry-detail-loading";
import { ProposalPaper } from "./proposal-paper";
import { ProposalThread } from "./proposal-thread";
import { OtherVersions, ProposalChanges, ReplacedNote } from "./proposal-versions";
import { isThreadOpen } from "./proposal.format";
import { useEnquiryHotel } from "./use-enquiry-hotel";

interface ProposalProps {
  readonly proposal: HotelProposalClientView;
}

/** Back to where the client came from; from a notice, with nothing behind, to the proposal's enquiry. */
function useBack(proposal: HotelProposalClientView | undefined): () => void {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else if (proposal)
      router.replace({ pathname: "/portal/requests/[id]", params: { id: proposal.enquiryId } });
    else router.replace("/portal/requests");
  };
}

function ProposalHeader({ proposal }: { readonly proposal: HotelProposalClientView | undefined }) {
  const { isWide } = useWindowClass();
  const back = useBack(proposal);
  const { name } = useEnquiryHotel(proposal?.hotelId ?? "");
  const subtitle = proposal ? `The hotel’s proposal, version ${proposal.versionNumber}` : undefined;
  if (!isWide) return <ScreenHeader title={name} subtitle={subtitle} onBack={back} />;
  return (
    <Stack gap={2}>
      <BackLink label="Back" onPress={back} />
      <ScreenHeader size="display" title={name} subtitle={subtitle} />
    </Stack>
  );
}

/** The comments on their own card, bubbles and field alike standing on night. */
function CommentsCard({ proposal }: ProposalProps) {
  return (
    <Card className="p-4.5 md:rounded-3xl md:px-6.5 md:py-5.5">
      <ProposalThread
        proposalId={proposal.id}
        side="client"
        isOpen={isThreadOpen(proposal.status)}
      />
    </Card>
  );
}

function ProposalBody({ proposal }: ProposalProps) {
  const { isWide } = useWindowClass();
  const versions = useHotelProposals(proposal.enquiryId).data?.items ?? [];
  const paper = <ProposalPaper proposal={proposal} isOnItsPage />;
  const replaced = <ReplacedNote proposal={proposal} versions={versions} />;
  const changes = <ProposalChanges proposal={proposal} versions={versions} />;
  const others = <OtherVersions proposal={proposal} versions={versions} />;
  const comments = <CommentsCard proposal={proposal} />;
  if (!isWide)
    return (
      <Stack gap={4}>
        {replaced}
        {paper}
        {changes}
        {comments}
        {others}
      </Stack>
    );
  return (
    <Columns ratios={[1.2, 1]} gap={5.5} align="start">
      <Stack gap={5}>
        {comments}
        {changes}
      </Stack>
      <Stack gap={5}>
        {replaced}
        {paper}
        {others}
      </Stack>
    </Columns>
  );
}

/**
 * CP-10: one version of a hotel's proposal in full: its price and what of, the client's answer, its
 * document, the comments with AMPM, and the other versions. Client amounts only; the internal total
 * never reaches this screen.
 */
export function ProposalScreen({ proposalId }: { readonly proposalId: string }) {
  const proposal = useHotelProposal(proposalId);
  const goToSignIn = useGoToSignIn();
  return (
    <Screen width="split" header={<ProposalHeader proposal={proposal.data} />}>
      {proposal.isPending ? (
        <EnquiryDetailLoading />
      ) : proposal.isError ? (
        <QueryErrorState
          error={proposal.error}
          onRetry={() => void proposal.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to read this proposal" }}
          notFound={{ title: "We can’t find this proposal" }}
        />
      ) : (
        <KeepState key={proposal.data.id}>
          <ProposalBody proposal={proposal.data} />
        </KeepState>
      )}
    </Screen>
  );
}
