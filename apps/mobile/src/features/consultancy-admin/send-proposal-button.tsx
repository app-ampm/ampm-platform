import { useState } from "react";

import { Button, type ButtonProps } from "@ampm/ui";

import { AskFamilySheet } from "./ask-family-sheet";
import { useSendProposal, type ProposalToSend } from "./use-send-proposal";

export interface SendProposalButtonProps
  extends ProposalToSend, Pick<ButtonProps, "size" | "className"> {
  /** The wedding the enquiry is on, whose family is then asked to approve it; null for a plain enquiry. */
  readonly projectId: string | null;
}

/**
 * Sends a draft to the client: from then on that version can't change. The gold button on the enquiry
 * and on the proposal's own page. On a wedding it first asks by when the family should answer.
 *
 *   <SendProposalButton proposal={draft} enquiryId={enquiry.id} projectId={null} callName="Ananya" />
 */
export function SendProposalButton({
  projectId,
  size = "lg",
  className,
  ...toSend
}: SendProposalButtonProps) {
  const [isAsking, setIsAsking] = useState(false);
  const { send, isPending } = useSendProposal(toSend);
  const press = (): void => (projectId ? setIsAsking(true) : send());
  return (
    <>
      <Button size={size} icon="send" loading={isPending} onPress={press} className={className}>
        {`Send version ${toSend.proposal.versionNumber} to ${toSend.callName}`}
      </Button>
      {projectId ? (
        <AskFamilySheet {...toSend} open={isAsking} onClose={() => setIsAsking(false)} />
      ) : null}
    </>
  );
}
