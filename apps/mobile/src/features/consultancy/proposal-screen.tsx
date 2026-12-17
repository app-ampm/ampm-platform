import { useRouter } from "expo-router";

import { useHotelProposal } from "@ampm/api-client";
import type { HotelProposalClientView } from "@ampm/core";
import { QueryErrorState, Screen, ScreenHeader, Skeleton, Stack, StatusChip } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";

import { proposalBadge } from "./consultancy.format";
import { ProposalDetail } from "./proposal-detail";

/** Back to where the client came from; from a notice, with nothing behind, to the proposal's request. */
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
  const back = useBack(proposal);
  const badge = proposal ? proposalBadge[proposal.status] : null;
  return (
    <ScreenHeader
      eyebrow="Hotel proposal"
      title={proposal ? `Version ${proposal.versionNumber}` : "Proposal"}
      onBack={back}
      trailing={badge ? <StatusChip label={badge.label} tone={badge.tone} /> : null}
    />
  );
}

/**
 * CP-10: one proposal version in full: its lines and client total, its validity and the decision, the
 * proposal document to open through a minted link, the other versions, and the comment thread with
 * AMPM. Client amounts only; the internal total never reaches this screen.
 */
export function ProposalScreen({ proposalId }: { readonly proposalId: string }) {
  const proposal = useHotelProposal(proposalId);
  const goToSignIn = useGoToSignIn();
  let body;
  if (proposal.isPending)
    body = (
      <Stack gap={4} testID="proposal-loading">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-24 w-full" />
      </Stack>
    );
  else if (proposal.isError)
    body = (
      <QueryErrorState
        error={proposal.error}
        onRetry={() => void proposal.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to view this proposal" }}
        notFound={{ title: "Proposal not found" }}
      />
    );
  else body = <ProposalDetail key={proposal.data.id} proposal={proposal.data} />;
  return (
    <Screen width="content" header={<ProposalHeader proposal={proposal.data} />}>
      {body}
    </Screen>
  );
}
