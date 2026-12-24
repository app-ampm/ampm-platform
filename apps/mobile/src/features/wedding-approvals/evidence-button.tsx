import type { UseMutationResult } from "@tanstack/react-query";
import { Linking } from "react-native";

import { isAppError, type DocumentLinkView } from "@ampm/core";
import { Button, useToast } from "@ampm/ui";

export interface EvidenceButtonProps {
  /** Mints the link of the record the message is kept with. */
  readonly link: Pick<UseMutationResult<DocumentLinkView, Error, string>, "mutate" | "isPending">;
  readonly documentId: string;
  /** Whose message it is: "Rhea Shah". */
  readonly name: string;
}

/**
 * Opens the message kept with an answer; each press asks for its own short link, which is recorded.
 *
 *   <EvidenceButton link={useApprovalEvidenceLink(approvalId)} documentId={documentId} name={approver.name} />
 */
export function EvidenceButton({ link, documentId, name }: EvidenceButtonProps) {
  const toast = useToast();
  const open = (): void => {
    if (link.isPending) return;
    link.mutate(documentId, {
      onSuccess: ({ url }) => void Linking.openURL(url),
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "Their message didn’t open. Try again.",
          tone: "danger",
        }),
    });
  };
  return (
    <Button
      variant="secondary"
      size="sm"
      icon="file"
      loading={link.isPending}
      onPress={open}
      accessibilityLabel={`Open the message from ${name}`}
      testID={`evidence-${documentId}`}
    >
      Open their message
    </Button>
  );
}
