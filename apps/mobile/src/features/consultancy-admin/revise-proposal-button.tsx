import { useRouter } from "expo-router";

import { useReviseProposal } from "@ampm/api-client";
import type { HotelProposalInternalView } from "@ampm/core";
import { Button, cn, useToast } from "@ampm/ui";

import { useMoveOn } from "@/navigation/use-move-on";

import { proposalEditorHref } from "./queue-filter";
import { useFailureToast } from "./use-failure-toast";

export interface ReviseProposalButtonProps {
  readonly proposal: Pick<HotelProposalInternalView, "id" | "versionNumber" | "status">;
  readonly enquiryId: string;
  readonly className?: string | undefined;
}

/**
 * A version the client has can't change, so changing it drafts the next one from it and opens that draft.
 * It is the gold button once the client has asked for changes.
 */
export function ReviseProposalButton({
  proposal,
  enquiryId,
  className,
}: ReviseProposalButtonProps) {
  const router = useRouter();
  const moveOn = useMoveOn();
  const toast = useToast();
  const fail = useFailureToast();
  const revise = useReviseProposal(proposal.id, enquiryId);
  const isAsked = proposal.status === "revision_requested";
  const onRevise = (): void =>
    revise.mutate(undefined, {
      onSuccess: (created) => {
        toast.show({ title: `Version ${created.versionNumber} drafted`, tone: "success" });
        moveOn(() => router.push(proposalEditorHref(enquiryId, created.id)));
      },
      onError: fail("Could not revise the proposal"),
    });
  return (
    <Button
      variant={isAsked ? "primary" : "secondary"}
      size="lg"
      icon="refresh"
      loading={revise.isPending}
      onPress={onRevise}
      className={cn("self-stretch", className)}
    >
      {`Revise as version ${proposal.versionNumber + 1}`}
    </Button>
  );
}
