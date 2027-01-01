import type { ReactNode } from "react";

import { useInvitation } from "@ampm/api-client";
import type { GuestBatch, InvitationListItem, InvitationWords } from "@ampm/core";
import { Button, Row, Section, SectionError, Text } from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { SideSwitch } from "@/features/invitations/side-switch";
import { useSide } from "@/features/invitations/use-side";
import { WordsCard } from "@/features/invitations/words-card";

import { NextBatchFields } from "./next-batch-fields";
import { SentSoFar } from "./sent-so-far";
import { useNextBatch, type NextBatchForm } from "./use-next-batch";
import { WhatItDoes } from "./what-it-does";

interface WordsProps {
  readonly form: NextBatchForm;
  readonly words: InvitationWords;
}

/** The words the family said yes to, and a way to get them oneself first. */
function TheWords({ form, words }: WordsProps) {
  const shown = useSide(words);
  return (
    <Section title="What they read" trailing={<SideSwitch words={shown} />}>
      {shown.text ? <WordsCard text={shown.text} /> : null}
      <Row gap={4.5} wrap>
        <Button
          variant="secondary"
          loading={form.isTrying}
          onPress={() => form.sendToMe(shown.side === "groom" ? "groom" : "bride")}
          testID="batch-to-me"
        >
          Send it to me first
        </Button>
        <Text tone="muted" className="min-w-48 flex-1 text-md">
          Each home gets its own greeting and link around these words.
        </Text>
      </Row>
    </Section>
  );
}

export interface NextBatchPanelProps {
  readonly projectId: string;
  /** One the family said yes to. */
  readonly invitation: InvitationListItem;
  /** What goes: the choice between those that can. */
  readonly which: ReactNode;
  readonly onSent: (batch: GuestBatch) => void;
}

/**
 * The next batch (ASendInvites): who gets the invitation, how, in which language and when; the words as the family
 * agreed to them and what went before; and beside them what sending would do, with the button that does it.
 *
 *   <NextBatchPanel key={invitation.id} projectId={projectId} invitation={invitation} which={which} onSent={open} />
 */
export function NextBatchPanel({ projectId, invitation, which, onSent }: NextBatchPanelProps) {
  const form = useNextBatch(projectId, invitation, onSent);
  const { data, isError, error, refetch } = useInvitation({
    projectId,
    invitationId: invitation.id,
  });
  const agreed = data?.versions.find(({ status }) => status === "approved");
  return (
    <PageColumns
      look="close"
      main={
        <>
          <Section title="Who gets it" testID="next-batch">
            {which}
            <NextBatchFields form={form} invitation={invitation} />
          </Section>
          {agreed ? <TheWords form={form} words={agreed.words} /> : null}
          {isError && !data ? (
            <SectionError title="What they read" error={error} onRetry={() => void refetch()} />
          ) : null}
          <SentSoFar projectId={projectId} />
        </>
      }
      side={<WhatItDoes form={form} projectId={projectId} title={invitation.title} />}
      testID="next-batch-columns"
    />
  );
}
