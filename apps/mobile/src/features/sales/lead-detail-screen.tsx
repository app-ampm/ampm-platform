import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { useLead } from "@ampm/api-client";
import type { LeadView } from "@ampm/core";
import { QueryErrorState, Screen, Skeleton, Stack } from "@ampm/ui";

import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { LeadActivitySheet } from "./lead-activity-sheet";
import { LeadDetailBody } from "./lead-detail-body";
import { LeadHeader } from "./lead-header";
import { LeadInviteSheet } from "./lead-invite-sheet";

function DetailLoading() {
  return (
    <Stack gap={4.5} testID="lead-loading">
      <Skeleton className="h-20 w-full rounded-md" />
      <Skeleton className="h-72 w-full rounded-md" />
    </Stack>
  );
}

function DetailBody({
  lead,
  onAddNote,
  onInvite,
}: {
  readonly lead: UseQueryResult<LeadView>;
  readonly onAddNote: () => void;
  readonly onInvite: () => void;
}) {
  const goToSignIn = useGoToSignIn();
  if (lead.isPending) return <DetailLoading />;
  if (lead.isError) {
    return (
      <QueryErrorState
        error={lead.error}
        onRetry={() => void lead.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: "Sign in to view this lead" }}
        notFound={{ title: "Lead not found", description: "It may have been removed." }}
      />
    );
  }
  return <LeadDetailBody lead={lead.data} onAddNote={onAddNote} onInvite={onInvite} />;
}

/**
 * One lead (Admin-Lead, TW-11): the name with the ways to reach them, how far they
 * have come, what they need now with the invitation, and everything on file. The note and invitation sheets are held here,
 * above the layout, so they and their drafts survive a resize.
 *
 *   <LeadDetailScreen leadId={id} />
 */
export function LeadDetailScreen({ leadId }: { readonly leadId: string }) {
  const back = useBackTo("/leads");
  const lead = useLead(leadId);
  const [isLogging, setLogging] = useState(false);
  const [isInviting, setInviting] = useState(false);
  return (
    <Screen width="wide" header={<LeadHeader lead={lead.data} onBack={back} />}>
      <DetailBody
        lead={lead}
        onAddNote={() => setLogging(true)}
        onInvite={() => setInviting(true)}
      />
      <LeadActivitySheet leadId={isLogging ? leadId : null} onClose={() => setLogging(false)} />
      {lead.data ? (
        <LeadInviteSheet lead={lead.data} open={isInviting} onClose={() => setInviting(false)} />
      ) : null}
    </Screen>
  );
}
