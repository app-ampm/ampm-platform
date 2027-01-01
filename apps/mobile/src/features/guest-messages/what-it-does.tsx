import { capitalised, type GuestBatchCheck } from "@ampm/core";
import { Button, Callout, ConfirmSheet, Skeleton, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";
import { PhoneNeeded, useIsPhoneNeeded } from "@/features/guests/phone-needed";

import {
  checkNotes,
  homesWords,
  momentWords,
  reachedHomes,
  waysWords,
} from "./guest-messages.format";
import type { NextBatchForm } from "./use-next-batch";

export interface WhatItDoesProps {
  readonly form: NextBatchForm;
  readonly projectId: string;
  /** What goes: "Invitation suite". */
  readonly title: string;
}

/** Whether it goes later than now: at the time somebody chose, or in the morning. */
const goesLater = (sendAt: string, now: Date): boolean =>
  new Date(sendAt).getTime() - now.getTime() > 60_000;

/** When it goes, for the card and for the question before it does. */
function whenWords(sendAt: string): string {
  const now = new Date();
  return goesLater(sendAt, now) ? `It goes ${momentWords(sendAt, now)}.` : "It goes now.";
}

/** The question before anybody is written to: nothing that has gone comes back. */
function SendIt({ form, title }: Omit<WhatItDoesProps, "projectId">) {
  const { check, canSend, isAsking, isSending } = form;
  const homes = homesWords(check ? reachedHomes(check) : 0);
  return (
    <>
      <Button size="lg" fullWidth disabled={!canSend} onPress={form.ask} testID="batch-send">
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

interface Words {
  readonly title: string;
  readonly lines: readonly string[];
}

/** What the card says of the batch as it stands: what is still to choose, or how many homes it is ready for. */
function wordsOf({ check, isWhole, draft }: NextBatchForm): Words | null {
  if (!isWhole) {
    return {
      title: "Choose when it goes",
      lines: ["Write the day and the time to see whom it reaches."],
    };
  }
  if (!check) return null;
  const homes = reachedHomes(check);
  const notes = checkNotes(check);
  if (homes === 0) return { title: "Nobody is left to send it to", lines: notes };
  if (check.needSide > 0 && draft.othersRead === null) {
    return {
      title: "Whose words do they read?",
      lines: ["Choose that first, for the homes of both sides."],
    };
  }
  return { title: `Ready for ${homesWords(homes)}`, lines: [whenWords(check.sendAt), ...notes] };
}

/** By which way the homes are reached, and when. */
function HowItGoes({ check }: { readonly check: GuestBatchCheck }) {
  const { byWhatsapp, byEmail, byHand, sendAt } = check;
  const now = new Date();
  const ways = [
    { key: "whatsapp", label: "By WhatsApp", count: byWhatsapp },
    { key: "email", label: "By email", count: byEmail },
    { key: "hand", label: "By hand", count: byHand },
  ];
  return (
    <Panel title="When it goes" testID="batch-ways">
      <FactRows
        isNarrow
        items={[
          ...ways
            .filter(({ count }) => count > 0)
            .map(({ key, label, count }) => ({ key, label, value: homesWords(count) })),
          {
            key: "when",
            label: "Goes out",
            value: goesLater(sendAt, now) ? capitalised(momentWords(sendAt, now)) : "Now",
          },
        ]}
      />
      <Text className="text-sm">Nothing is sent between 21:00 and 09:00.</Text>
    </Panel>
  );
}

/**
 * Beside the choices, what sending them would do as the server counted it (ASendInvites): on ivory how many homes it is
 * ready for with the button that sends it, which asks once more, and under it by which way and when.
 *
 *   <WhatItDoes form={form} projectId={projectId} title={invitation.title} />
 */
export function WhatItDoes({ form, projectId, title }: WhatItDoesProps) {
  const { check, refusal, isWhole } = form;
  const isPhoneNeeded = useIsPhoneNeeded(projectId);
  if (isWhole && isPhoneNeeded) return <PhoneNeeded projectId={projectId} />;
  if (isWhole && refusal) return <Callout kind="warning" title={refusal} testID="batch-refusal" />;
  const words = wordsOf(form);
  if (!words) return <Skeleton className="h-56 w-full rounded-md" testID="batch-counting" />;
  return (
    <>
      <Panel tone="ivory" title={words.title} testID="batch-check">
        <Stack gap={2} className="pb-2">
          {words.lines.map((line) => (
            <Text key={line} className="text-md">
              {line}
            </Text>
          ))}
        </Stack>
        <SendIt form={form} title={title} />
      </Panel>
      {isWhole && check && reachedHomes(check) > 0 ? <HowItGoes check={check} /> : null}
    </>
  );
}
