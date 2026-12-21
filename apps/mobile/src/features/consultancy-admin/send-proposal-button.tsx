import { useShareProposal } from "@ampm/api-client";
import type { HotelProposalInternalView } from "@ampm/core";
import { Button, useToast, type ButtonProps } from "@ampm/ui";

import { useFailureToast } from "./use-failure-toast";

export interface SendProposalButtonProps extends Pick<ButtonProps, "size" | "className"> {
  /** The draft to send. */
  readonly proposal: Pick<HotelProposalInternalView, "id" | "versionNumber">;
  readonly enquiryId: string;
  /** Who it goes to: "Ananya". */
  readonly callName: string;
  readonly onSent?: (() => void) | undefined;
}

/**
 * Sends a draft to the client: from then on that version can't change. The gold button on the enquiry
 * and on the proposal's own page.
 *
 *   <SendProposalButton proposal={draft} enquiryId={enquiry.id} callName="Ananya" />
 */
export function SendProposalButton({
  proposal,
  enquiryId,
  callName,
  onSent,
  size = "lg",
  className,
}: SendProposalButtonProps) {
  const toast = useToast();
  const fail = useFailureToast();
  const share = useShareProposal(proposal.id, enquiryId);
  const version = proposal.versionNumber;
  const send = (): void =>
    share.mutate(undefined, {
      onSuccess: () => {
        toast.show({ title: `Version ${version} sent to ${callName}`, tone: "success" });
        onSent?.();
      },
      onError: fail("Could not send the proposal"),
    });
  return (
    <Button size={size} icon="send" loading={share.isPending} onPress={send} className={className}>
      {`Send version ${version} to ${callName}`}
    </Button>
  );
}
