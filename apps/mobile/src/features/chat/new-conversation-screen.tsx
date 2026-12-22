import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";

import { useHotel, useOpenConversation } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { Button, Callout, Card, Input, Screen, ScreenHeader, Stack } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { FormGate } from "@/components/form-gate";
import { useMoveOn } from "@/navigation/use-move-on";
import { useWindowClass } from "@/navigation/use-window-class";

import { ChatSide } from "./chat-side";
import { MESSAGE_MAX_LENGTH, SUBJECT_MAX_LENGTH } from "./chat.format";

/** What the conversation is about, when it was opened from a hotel or an enquiry. */
export interface ConversationAbout {
  readonly hotelId?: string | undefined;
  readonly enquiryId?: string | undefined;
}

/** The subject starts from the hotel's name when the person came from it; they can change it. */
function useStartingSubject(about: ConversationAbout): string {
  const hotel = useHotel(about.hotelId ?? "");
  if (about.enquiryId) return "My hotel enquiry";
  return hotel.data?.name ?? "";
}

/** The form's state and its one mutation: open the conversation, then go straight into it. */
function useNewConversation(about: ConversationAbout) {
  const router = useRouter();
  const moveOn = useMoveOn();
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
        onSuccess: ({ id }) =>
          moveOn(() => router.replace({ pathname: "/portal/chat/[id]", params: { id } })),
      },
    );
  };
  const errorText = open.error
    ? isAppError(open.error)
      ? open.error.message
      : "Your message didn’t reach us. Try again."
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

/** The API's refusal, then what it is about, the message, and Send. */
function NewConversationFields({ form }: { readonly form: ReturnType<typeof useNewConversation> }) {
  return (
    <Card tone="paper" className="gap-4 p-4.5 md:rounded-3xl md:px-7 md:py-6" testID="new-chat">
      {form.errorText ? <Callout kind="danger" title={form.errorText} /> : null}
      <Input
        label="What is it about?"
        value={form.shownSubject}
        onChangeText={form.setSubject}
        placeholder="The menu tasting"
        maxLength={SUBJECT_MAX_LENGTH}
        required
        testID="new-chat-subject"
      />
      <Input
        label="Your message"
        value={form.body}
        onChangeText={form.setBody}
        placeholder="Can Kabir’s parents come too?"
        multiline
        maxLength={MESSAGE_MAX_LENGTH}
        required
        testID="new-chat-body"
      />
      <Button
        fullWidth
        onPress={form.send}
        disabled={!form.canSend}
        loading={form.isSending}
        testID="new-chat-send"
      >
        Send to AMPM
      </Button>
    </Card>
  );
}

function NewConversation({ about }: { readonly about: ConversationAbout }) {
  const router = useRouter();
  const { isWide, isDesktop } = useWindowClass();
  const form = useNewConversation(about);
  const back = () => router.back();
  const fields = <NewConversationFields form={form} />;
  if (!isWide)
    return (
      <Screen
        width="content"
        header={
          <ScreenHeader title="Ask AMPM" subtitle="Someone at AMPM answers here." onBack={back} />
        }
      >
        {fields}
      </Screen>
    );
  return (
    <Screen
      width={isDesktop ? "split" : "content"}
      header={
        <Stack gap={3}>
          <BackLink label="Back" onPress={back} />
          <ScreenHeader
            size="display"
            title="Ask AMPM"
            subtitle="A hotel, a date, your plan: someone at AMPM answers here."
          />
        </Stack>
      }
    >
      <View className="flex-row items-start gap-5.5">
        <View className="min-w-0 flex-1">{fields}</View>
        {isDesktop ? <ChatSide /> : null}
      </View>
    </Screen>
  );
}

/**
 * CP-42: start a conversation with AMPM (D-222): what it is about and the first message. Opened from a
 * hotel or an enquiry, it is about that one and starts from its name. Signed out, it asks for the
 * sign-in first. A form screen: a way back, no tab bar. At `/portal/chat/new`.
 */
export function NewConversationScreen({ about }: { readonly about: ConversationAbout }) {
  return (
    <FormGate title="Ask AMPM" signInTitle="Sign in to write to AMPM">
      <NewConversation about={about} />
    </FormGate>
  );
}
