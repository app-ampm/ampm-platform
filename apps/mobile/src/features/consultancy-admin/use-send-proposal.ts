import { useShareProposal } from "@ampm/api-client";
import type { HotelProposalInternalView } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { useFailureToast } from "./use-failure-toast";

export interface ProposalToSend {
  /** The draft to send. */
  readonly proposal: Pick<HotelProposalInternalView, "id" | "versionNumber" | "validUntil">;
  readonly enquiryId: string;
  /** Who it goes to: "Ananya". */
  readonly callName: string;
  readonly onSent?: (() => void) | undefined;
}

/**
 * Sends a draft to the client: from then on that version can't change. On a wedding its family is asked to
 * answer it, by the day given or the usual one.
 *
 *   const { send, isPending } = useSendProposal({ proposal, enquiryId, callName: "Ananya" });
 *   send("2027-01-20");
 */
export function useSendProposal({ proposal, enquiryId, callName, onSent }: ProposalToSend) {
  const toast = useToast();
  const fail = useFailureToast();
  const share = useShareProposal(proposal.id, enquiryId);
  const send = (answerBy?: string): void =>
    share.mutate(answerBy ? { answerBy } : undefined, {
      onSuccess: () => {
        const title = `Version ${proposal.versionNumber} sent to ${callName}`;
        toast.show({ title, tone: "success" });
        onSent?.();
      },
      onError: fail("Could not send the proposal"),
    });
  return { send, isPending: share.isPending };
}
