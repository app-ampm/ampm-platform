import { useState } from "react";
import { Linking } from "react-native";

import { useGuestHandMessage, useSettleGuestMessage } from "@ampm/api-client";
import {
  formatNearDay,
  isAppError,
  type GuestHandMessage,
  type GuestHandOutcome,
  type GuestMessage,
} from "@ampm/core";
import {
  Button,
  Callout,
  copyText,
  politeLiveRegion,
  Row,
  Sheet,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { householdHref } from "@/features/guests/guests.format";
import { WordsCard } from "@/features/invitations/words-card";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";
import { whatsappUrl } from "@/lib/contact-links";
import { usePageLink } from "@/navigation/use-page-link";

/** Opens the chat with the words in it, or gives them to be put there by hand. */
function OpenOrCopy({ phone, text }: GuestHandMessage) {
  const toast = useToast();
  const [copied, setCopied] = useState<boolean | null>(null);
  const url = whatsappUrl(phone, text);
  const copy = copyText;
  const open = (): void => {
    if (url === null) return;
    Linking.openURL(url).catch(() =>
      toast.show({ title: "This device can’t open WhatsApp", tone: "danger" }),
    );
  };
  return (
    <Stack gap={2}>
      <Row gap={2.5} wrap>
        {url ? (
          <Button icon="message" onPress={open} testID="hand-open">
            Open WhatsApp
          </Button>
        ) : null}
        {copy ? (
          <Button
            variant="secondary"
            icon="copy"
            onPress={() => void copy(text).then(setCopied)}
            testID="hand-copy"
          >
            Copy the words
          </Button>
        ) : null}
      </Row>
      {copied === null ? null : (
        <Text variant="bodySmall" tone={copied ? "body" : "alert"} {...politeLiveRegion()}>
          {copied ? "Words copied." : "Could not copy them. Select them above and copy them."}
        </Text>
      )}
    </Stack>
  );
}

interface OneProps {
  readonly projectId: string;
  readonly message: GuestMessage;
}

/** The number and the words, for a message nobody sent yet. */
function ToSend({ projectId, message, isOpen }: OneProps & { readonly isOpen: boolean }) {
  const hand = useGuestHandMessage(projectId, isOpen ? message.id : null);
  if (hand.data) {
    return (
      <Stack gap={3}>
        <Text>
          {`${message.to ?? message.household.name}, `}
          <Text weight="semibold" tone="primary" selectable>
            {hand.data.phone}
          </Text>
        </Text>
        <WordsCard text={hand.data.text} tone="flat" />
        <Text tone="muted" className="text-md">
          Their own link is in it, so send it to them alone.
        </Text>
        <OpenOrCopy {...hand.data} />
      </Stack>
    );
  }
  if (!hand.isError) return <Skeleton className="h-48 w-full" testID="hand-loading" />;
  const title = isAppError(hand.error) ? hand.error.message : "That didn’t reach us.";
  return (
    <Callout
      kind="warning"
      title={title}
      action={{ label: "Try again", onPress: () => void hand.refetch() }}
      testID="hand-refusal"
    />
  );
}

/** What somebody said came of it. */
function Settled({ status, sentBy, sentAt }: GuestMessage) {
  const who = sentBy?.name ?? "Somebody of the team";
  const when = sentAt ? ` on ${formatNearDay(sentAt, new Date())}` : "";
  return (
    <Text>
      {status === "failed" ? `${who} found that the number is wrong.` : `${who} sent it${when}.`}
    </Text>
  );
}

interface OutcomesProps extends OneProps {
  readonly onClose: () => void;
}

const SAID: Readonly<Record<GuestHandOutcome["outcome"], string>> = {
  sent: "Marked as sent",
  wrong_number: "Marked as a wrong number",
  by_hand: "It waits to be sent again",
};

/** Keeps what somebody says of it, one thing at a time. */
function useSay({ projectId, message, onClose }: OutcomesProps) {
  const settle = useSettleGuestMessage(projectId, message.id);
  const change = useSheetChange(onClose);
  const say = (outcome: GuestHandOutcome["outcome"]): void => {
    if (settle.isPending) return;
    change(settle, outcome, () => ({ title: SAID[outcome], tone: "success" }));
  };
  return { say, isPending: settle.isPending };
}

/** What came of it: it went, or the number is wrong; or neither after all. */
function Outcomes(props: OutcomesProps) {
  const { say, isPending } = useSay(props);
  const { message } = props;
  if (message.status !== "by_hand") {
    return (
      <Button
        variant="secondary"
        loading={isPending}
        onPress={() => say("by_hand")}
        testID="hand-undo"
      >
        That’s not right, take it back
      </Button>
    );
  }
  return (
    <Row gap={5} wrap>
      <Button
        variant="secondary"
        icon="check"
        loading={isPending}
        onPress={() => say("sent")}
        testID="hand-sent"
      >
        I sent it
      </Button>
      <Button
        variant="link"
        disabled={isPending}
        onPress={() => say("wrong_number")}
        testID="hand-wrong"
      >
        Wrong number
      </Button>
    </Row>
  );
}

export interface HandMessageSheetProps {
  readonly projectId: string;
  /** One that goes by hand; null keeps the sheet closed. */
  readonly message: GuestMessage | null;
  /** Whether it leads to the household's page, where its number and its link are put right. */
  readonly hasHouseholdLink: boolean;
  readonly onClose: () => void;
}

/**
 * A message somebody of the team sends from their own WhatsApp (TW-54, D-372): the number, the words with the
 * household's link in them, and what came of it.
 *
 *   <HandMessageSheet projectId={projectId} message={open} hasHouseholdLink onClose={close} />
 */
export function HandMessageSheet({
  projectId,
  message,
  hasHouseholdLink,
  onClose,
}: HandMessageSheetProps) {
  const link = usePageLink();
  // The last one stays while the sheet goes, so that nothing jumps on its way out.
  const shown = useLast(message);
  const of = shown ? { projectId, message: shown } : null;
  return (
    <Sheet
      open={message !== null}
      onClose={onClose}
      title={shown?.household.name ?? ""}
      footer={of ? <Outcomes {...of} onClose={onClose} /> : undefined}
      testID="hand-message"
    >
      {of?.message.status === "by_hand" ? <ToSend {...of} isOpen={message !== null} /> : null}
      {of && of.message.status !== "by_hand" ? <Settled {...of.message} /> : null}
      {of && hasHouseholdLink ? (
        <Button
          variant="link"
          size="sm"
          {...link(householdHref(projectId, of.message.household.id))}
          className="self-start"
          testID="hand-household"
        >
          See the household
        </Button>
      ) : null}
    </Sheet>
  );
}
