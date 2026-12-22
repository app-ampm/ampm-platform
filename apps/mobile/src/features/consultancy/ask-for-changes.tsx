import { useState } from "react";

import { Button, ConfirmSheet, Input } from "@ampm/ui";

import { useKeptFlag, useKeptText } from "@/lib/kept-state";

import { COMMENT_MAX_LENGTH } from "./proposal.format";
import type { ProposalDecisions } from "./use-proposal-decision";

export interface AskForChangesProps extends ProposalDecisions {
  readonly proposalId: string;
}

/** What should change, kept while the page turns and when the answer does not reach AMPM. */
function useChanges({ proposalId, decide }: AskForChangesProps) {
  const [isAsking, setIsAsking] = useKeptFlag(`changes-${proposalId}`);
  const [note, setNote] = useKeptText(`changes-${proposalId}`);
  const [isMissing, setIsMissing] = useState(false);
  const send = (): void => {
    const changes = note.trim();
    if (changes === "") return setIsMissing(true);
    decide({ decision: "revision_requested", note: changes }, () => {
      setIsAsking(false);
      setNote("");
    });
  };
  return {
    isAsking,
    open: () => setIsAsking(true),
    close: () => setIsAsking(false),
    note,
    write: (text: string) => {
      setNote(text);
      setIsMissing(false);
    },
    isMissing,
    send,
  };
}

/**
 * "Ask for changes" on a shared proposal: it asks what should change first, and the client's words go to
 * AMPM with the answer, as the first of the proposal's comments.
 *
 *   <AskForChanges proposalId={proposal.id} {...decisions} />
 */
export function AskForChanges(props: AskForChangesProps) {
  const changes = useChanges(props);
  const isSending = props.pending === "revision_requested";
  return (
    <>
      <Button
        variant="secondary"
        fullWidth
        loading={isSending}
        onPress={changes.open}
        className="flex-1"
        testID="proposal-changes"
      >
        Ask for changes
      </Button>
      <ConfirmSheet
        open={changes.isAsking}
        onClose={changes.close}
        title="What should change?"
        description="We take it up with the hotel and send you a new version."
        confirmLabel="Ask for changes"
        loading={isSending}
        onConfirm={changes.send}
        testID="proposal-changes-sheet"
      >
        <Input
          label="What you’d like changed"
          placeholder="e.g. Ten rooms fewer, and dinner on the terrace"
          value={changes.note}
          onChangeText={changes.write}
          errorText={changes.isMissing ? "Tell us what you’d like changed." : undefined}
          multiline
          required
          maxLength={COMMENT_MAX_LENGTH}
          testID="proposal-changes-note"
        />
      </ConfirmSheet>
    </>
  );
}
