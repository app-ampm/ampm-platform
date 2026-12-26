import { useInvitation } from "@ampm/api-client";
import type { GuestBatch, InvitationListItem, InvitationWords } from "@ampm/core";
import { Button, Callout, ConfirmSheet, Row, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PhoneNeeded, useIsPhoneNeeded } from "@/features/guests/phone-needed";
import { SideSwitch } from "@/features/invitations/side-switch";
import { useSide } from "@/features/invitations/use-side";
import { WordsCard } from "@/features/invitations/words-card";

import {
  checkNotes,
  homesWords,
  momentWords,
  reachedHomes,
  waysWords,
} from "./guest-messages.format";
import { NextBatchFields } from "./next-batch-fields";
import { useNextBatch, type NextBatchForm } from "./use-next-batch";

interface FormProps {
  readonly form: NextBatchForm;
}

/** The words the family said yes to, and a way to get them oneself first. */
function TheWords({ form, words }: FormProps & { readonly words: InvitationWords }) {
  const shown = useSide(words);
  return (
    <Stack gap={3}>
      <SideSwitch words={shown} />
      {shown.text ? <WordsCard text={shown.text} tone="flat" /> : null}
      <Row gap={3} wrap>
        <Button
          variant="secondary"
          icon="mail"
          loading={form.isTrying}
          onPress={() => form.sendToMe(shown.side === "groom" ? "groom" : "bride")}
          testID="batch-to-me"
        >
          Send it to me first
        </Button>
        <Text tone="muted" className="min-w-48 flex-1 text-md">
          Each home gets its own greeting and link around these words. Nobody gets a message between
          21:00 and 09:00.
        </Text>
      </Row>
    </Stack>
  );
}

/** Whether it goes later than now: at the time somebody chose, or in the morning. */
const goesLater = (sendAt: string, now: Date): boolean =>
  new Date(sendAt).getTime() - now.getTime() > 60_000;

/** When it goes, for the line under the count and for the question before it does. */
function whenWords(sendAt: string): string {
  const now = new Date();
  return goesLater(sendAt, now) ? `It goes ${momentWords(sendAt, now)}.` : "It goes now.";
}

/** What sending it would do, as the server counted it. */
function WhatItDoes({ form, projectId }: FormProps & { readonly projectId: string }) {
  const { check, refusal, isCounting, isWhole } = form;
  const isPhoneNeeded = useIsPhoneNeeded(projectId);
  if (!isWhole)
    return <Text tone="muted">Choose the day and the time to see whom it reaches.</Text>;
  if (isPhoneNeeded) return <PhoneNeeded projectId={projectId} />;
  if (refusal) return <Callout kind="warning" title={refusal} testID="batch-refusal" />;
  if (!check) {
    return isCounting ? <Skeleton className="h-16 w-full" testID="batch-counting" /> : null;
  }
  const notes = checkNotes(check);
  const homes = reachedHomes(check);
  return (
    <Stack gap={1.5} testID="batch-check">
      <Text weight="extrabold" className="text-lg">
        {homes === 0 ? "Nobody is left to send it to" : homesWords(homes)}
      </Text>
      {homes > 0 ? <Text>{`${waysWords(check)}. ${whenWords(check.sendAt)}`}</Text> : null}
      {notes.map((note) => (
        <Text key={note} tone="muted" className="text-md">
          {note}
        </Text>
      ))}
    </Stack>
  );
}

/** The question before anybody is written to: nothing that has gone comes back. */
function SendIt({ form, title }: FormProps & { readonly title: string }) {
  const { check, canSend, isAsking, isSending } = form;
  const homes = homesWords(check ? reachedHomes(check) : 0);
  return (
    <>
      <Button
        icon="send"
        disabled={!canSend}
        onPress={form.ask}
        className="self-start"
        testID="batch-send"
      >
        {canSend ? `Send it to ${homes}` : "Send it"}
      </Button>
      {check ? (
        <ConfirmSheet
          open={isAsking}
          onClose={form.close}
          title={`Send “${title}” to ${homes}?`}
          description={`${waysWords(check)}. ${whenWords(check.sendAt)} What has gone can’t be taken back.`}
          confirmLabel={`Send it to ${homes}`}
          loading={isSending}
          onConfirm={form.send}
          testID="batch-confirm"
        />
      ) : null}
    </>
  );
}

export interface NextBatchPanelProps {
  readonly projectId: string;
  /** One the family said yes to. */
  readonly invitation: InvitationListItem;
  readonly onSent: (batch: GuestBatch) => void;
}

/**
 * The next batch (Admin-Invitations): who gets the invitation, how, in which language and when; the words as the family
 * agreed to them; what sending would do; and the button that does it, which asks once more.
 *
 *   <NextBatchPanel key={invitation.id} projectId={projectId} invitation={invitation} onSent={open} />
 */
export function NextBatchPanel({ projectId, invitation, onSent }: NextBatchPanelProps) {
  const form = useNextBatch(projectId, invitation, onSent);
  const { data, isError, error, refetch } = useInvitation({
    projectId,
    invitationId: invitation.id,
  });
  const agreed = data?.versions.find(({ status }) => status === "approved");
  return (
    <Panel title="Next batch" testID="next-batch">
      <Stack gap={5}>
        <NextBatchFields form={form} invitation={invitation} />
        {agreed ? <TheWords form={form} words={agreed.words} /> : null}
        {isError && !data ? (
          <SectionError title="The words" error={error} onRetry={() => void refetch()} />
        ) : null}
        <WhatItDoes form={form} projectId={projectId} />
        <SendIt form={form} title={invitation.title} />
      </Stack>
    </Panel>
  );
}
