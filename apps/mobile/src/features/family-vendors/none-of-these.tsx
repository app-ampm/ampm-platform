import { useState } from "react";

import { listInWords, PROPOSAL_COMMENT_MAX } from "@ampm/core";
import { Button, ConfirmSheet, Input } from "@ampm/ui";

import { NotePanel } from "@/components/note-panel";
import { useKeptFlag, useKeptText } from "@/lib/kept-state";

import type { FamilyWork } from "./family-works";
import { useNoneOfThem } from "./use-vendor-choice";
import { noneWords } from "./vendors-page.format";

export interface NoneOfTheseProps {
  readonly projectId: string;
  readonly work: FamilyWork;
}

/** What is missing, kept while the page turns and when it does not reach AMPM. */
function useMissing({ projectId, work }: NoneOfTheseProps) {
  const [isAsking, setAsking] = useKeptFlag(`none-${work.key}`);
  const [missing, setMissing] = useKeptText(`none-${work.key}`);
  const [isBlank, setBlank] = useState(false);
  const none = useNoneOfThem(projectId);
  const send = (): void => {
    const said = missing.trim();
    if (said === "") return setBlank(true);
    none.send(work.open, said, () => {
      setAsking(false);
      setMissing("");
    });
  };
  const write = (text: string): void => {
    setMissing(text);
    setBlank(false);
  };
  return { isAsking, setAsking, missing, write, isBlank, send, isSending: none.isSending };
}

/**
 * "None of these feels right?" (AVendors2): no to everybody still open for a work, with what is missing, so AMPM
 * can look again.
 *
 *   <NoneOfThese projectId={wedding.id} work={work} />
 */
export function NoneOfThese({ projectId, work }: NoneOfTheseProps) {
  const none = useMissing({ projectId, work });
  const names = listInWords(work.open.map(({ option }) => option.vendor.name));
  return (
    <NotePanel icon="message" {...noneWords(work)}>
      <Button
        variant="secondary"
        onPress={() => none.setAsking(true)}
        className="self-start"
        testID="vendors-none"
      >
        {work.open.length === 1 ? "Not this one" : "None of these"}
      </Button>
      <ConfirmSheet
        open={none.isAsking}
        onClose={() => none.setAsking(false)}
        title="What’s missing?"
        description={`That says no to ${names}. Tell us what you’d like instead, and we’ll look again.`}
        confirmLabel="Look again for us"
        loading={none.isSending}
        onConfirm={none.send}
        testID="vendors-none-sheet"
      >
        <Input
          label="What you’d like instead"
          placeholder="e.g. Somebody quieter, who costs a little less"
          value={none.missing}
          onChangeText={none.write}
          errorText={none.isBlank ? "Tell us what is missing, in a few words." : undefined}
          multiline
          required
          maxLength={PROPOSAL_COMMENT_MAX}
          testID="vendors-none-missing"
        />
      </ConfirmSheet>
    </NotePanel>
  );
}
