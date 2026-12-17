import { useState } from "react";
import { useRouter } from "expo-router";

import { useHotel, useOpenConversation } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { Button, Callout, Input, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { MESSAGE_MAX_LENGTH, SUBJECT_MAX_LENGTH } from "./chat.format";

/** What the conversation is about, when it was opened from a hotel or an enquiry. */
export interface ConversationAbout {
  readonly hotelId?: string | undefined;
  readonly enquiryId?: string | undefined;
}

/** The subject starts from the hotel's name when the person came from it; they can change it. */
function useStartingSubject(about: ConversationAbout): string {
  const hotel = useHotel(about.hotelId ?? "");
  if (about.enquiryId) return "About my hotel request";
  return hotel.data ? `About ${hotel.data.name}` : "";
}

/** The form's state and its one mutation: open the conversation, then go straight into it. */
function useNewConversation(about: ConversationAbout) {
  const router = useRouter();
  const open = useOpenConversation();
  const startingSubject = useStartingSubject(about);
  const [subject, setSubject] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const shownSubject = subject ?? startingSubject;
  const canSend = shownSubject.trim().length > 0 && body.trim().length > 0 && !open.isPending;
  const send = (): void => {
    if (!canSend) return;
    open.mutate(
      {
        subject: shownSubject.trim(),
        body: body.trim(),
        ...(about.enquiryId ? { hotelEnquiryId: about.enquiryId } : {}),
        ...(about.hotelId && !about.enquiryId ? { hotelId: about.hotelId } : {}),
      },
      {
        onSuccess: (conversation) =>
          router.replace({ pathname: "/portal/chat/[id]", params: { id: conversation.id } }),
      },
    );
  };
  const errorText = open.error
    ? isAppError(open.error)
      ? open.error.message
      : "Your message was not sent. Try again."
    : undefined;
  return {
    shownSubject,
    setSubject,
    body,
    setBody,
    canSend,
    send,
    isSending: open.isPending,
    errorText,
  };
}

/** The API's refusal, the subject and the message, and Send. */
function NewConversationFields({ form }: { readonly form: ReturnType<typeof useNewConversation> }) {
  return (
    <Stack gap={4}>
      {form.errorText ? <Callout kind="danger" title={form.errorText} /> : null}
      <Input
        label="Subject"
        value={form.shownSubject}
        onChangeText={form.setSubject}
        placeholder="Menu tasting dates"
        maxLength={SUBJECT_MAX_LENGTH}
        required
        testID="new-chat-subject"
      />
      <Input
        label="Message"
        value={form.body}
        onChangeText={form.setBody}
        placeholder="Write your question"
        multiline
        maxLength={MESSAGE_MAX_LENGTH}
        required
        testID="new-chat-body"
      />
      <Button
        onPress={form.send}
        disabled={!form.canSend}
        loading={form.isSending}
        testID="new-chat-send"
      >
        Send
      </Button>
    </Stack>
  );
}

/**
 * CP-42: start a conversation with AMPM (W4 slice 4c, D-222): a subject and the first message. Opened
 * from a hotel or an enquiry ("Ask AMPM"), it is about that one and its subject starts from it. A form
 * screen: a back button, no tab bar. At `/portal/chat/new`.
 */
export function NewConversationScreen({ about }: { readonly about: ConversationAbout }) {
  const router = useRouter();
  const form = useNewConversation(about);
  return (
    <Screen
      width="content"
      header={
        <ScreenHeader
          eyebrow="Live chat"
          title="Ask AMPM"
          subtitle="Your AMPM team replies here, usually within working hours."
          onBack={() => router.back()}
        />
      }
    >
      <NewConversationFields form={form} />
    </Screen>
  );
}
