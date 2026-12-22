import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";

import { useClientWeddings, useHotel, useOpenConversation } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { Button, Callout, Card, Input, Screen, ScreenHeader, Select, Stack } from "@ampm/ui";

import { BackLink } from "@/components/back-link";
import { FormGate } from "@/components/form-gate";
import { UnsavedSheet } from "@/components/unsaved-sheet";
import { useBackTo } from "@/navigation/use-back-to";
import { useUnsavedPage } from "@/navigation/use-unsaved-page";
import { useWindowClass } from "@/navigation/use-window-class";

import { ChatSide } from "./chat-side";
import { MESSAGE_MAX_LENGTH, SUBJECT_MAX_LENGTH } from "./chat.format";

const ALL_CHATS = "/portal/chat";

/** What the conversation is about, when it was opened from a hotel, an enquiry or a wedding. */
export interface ConversationAbout {
  readonly hotelId?: string | undefined;
  readonly enquiryId?: string | undefined;
  /** The wedding it is about, for a family on more than one; the server knows the only one (D-315). */
  readonly projectId?: string | undefined;
  /** What to call it to begin with: the name of the function they came from (CP-23, D-316). */
  readonly subject?: string | undefined;
}

/** The subject starts from the page the person came from, a hotel's or a function's; they can change it. */
function useStartingSubject(about: ConversationAbout): string {
  const hotel = useHotel(about.hotelId ?? "");
  if (about.enquiryId) return "My hotel enquiry";
  return about.subject?.slice(0, SUBJECT_MAX_LENGTH) ?? hotel.data?.name ?? "";
}

function failureText(error: Error): string {
  return isAppError(error) ? error.message : "Your message didn’t reach us. Try again.";
}

/**
 * Which wedding it is about, asked only of a family on more than one: an enquiry says so itself, and an
 * only wedding goes without saying.
 */
function useWhichWedding(about: ConversationAbout) {
  const weddings = useClientWeddings().data?.items ?? [];
  const [chosen, setChosen] = useState(about.projectId ?? null);
  const isAsked = weddings.length > 1 && !about.enquiryId;
  return {
    options: isAsked ? weddings.map(({ id, name }) => ({ value: id, label: name })) : [],
    chosen,
    choose: setChosen,
    isMissing: isAsked && chosen === null,
  };
}

/**
 * The form's state and its one mutation: open the conversation, then go straight into it. The page is
 * held while something written has not been sent.
 */
function useNewConversation(about: ConversationAbout) {
  const router = useRouter();
  const open = useOpenConversation();
  const startingSubject = useStartingSubject(about);
  const [subject, setSubject] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const which = useWhichWedding(about);
  const shownSubject = subject ?? startingSubject;
  const page = useUnsavedPage(body.trim() !== "" || shownSubject !== startingSubject);
  const isWritten = shownSubject.trim().length > 0 && body.trim().length > 0;
  const canSend = isWritten && !which.isMissing && !open.isPending;
  const send = (): void => {
    if (!canSend) return;
    open.mutate(
      {
        subject: shownSubject.trim(),
        body: body.trim(),
        ...(about.enquiryId ? { hotelEnquiryId: about.enquiryId } : {}),
        ...(about.hotelId && !about.enquiryId ? { hotelId: about.hotelId } : {}),
        ...(which.chosen && !about.enquiryId ? { projectId: which.chosen } : {}),
      },
      {
        onSuccess: ({ id }) =>
          page.moveOn(() => router.replace({ pathname: "/portal/chat/[id]", params: { id } })),
      },
    );
  };
  return {
    page,
    shownSubject,
    setSubject,
    body,
    setBody,
    which,
    canSend,
    send,
    isSending: open.isPending,
    errorText: open.error ? failureText(open.error) : undefined,
  };
}

/** Which of their weddings, for the few families on more than one; nothing for the rest. */
function WhichWedding({ which }: { readonly which: ReturnType<typeof useWhichWedding> }) {
  if (which.options.length === 0) return null;
  return (
    <Select
      label="Which wedding?"
      options={which.options}
      value={which.chosen}
      onChange={which.choose}
      testID="new-chat-wedding"
    />
  );
}

/** The API's refusal, then what it is about, the message, and Send. */
function NewConversationFields({ form }: { readonly form: ReturnType<typeof useNewConversation> }) {
  return (
    <Card tone="paper" className="gap-4 p-4.5 md:rounded-3xl md:px-7 md:py-6" testID="new-chat">
      {form.errorText ? <Callout kind="danger" title={form.errorText} /> : null}
      <WhichWedding which={form.which} />
      <Input
        label="What is it about?"
        value={form.shownSubject}
        onChangeText={form.setSubject}
        helpText="A few words, like “Visiting a hotel”"
        maxLength={SUBJECT_MAX_LENGTH}
        required
        testID="new-chat-subject"
      />
      <Input
        label="Your message"
        value={form.body}
        onChangeText={form.setBody}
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
  const back = useBackTo(ALL_CHATS);
  const { isWide, isDesktop } = useWindowClass();
  const form = useNewConversation(about);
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
        <UnsavedSheet {...form.page} />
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
      <UnsavedSheet {...form.page} />
    </Screen>
  );
}

/**
 * CP-42: start a conversation with AMPM (D-222): what it is about and the first message. Opened from a
 * hotel, an enquiry or a function, it is about that one and starts from its name; a family on more than one wedding
 * says which. Signed out, it asks for the
 * sign-in first. A form screen: a way back, which asks before a message is lost, and no tab bar. At
 * `/portal/chat/new`.
 */
export function NewConversationScreen({ about }: { readonly about: ConversationAbout }) {
  return (
    <FormGate title="Ask AMPM" signInTitle="Sign in to write to AMPM" home={ALL_CHATS}>
      <NewConversation about={about} />
    </FormGate>
  );
}
