import { useState } from "react";

import { useChatWeddings, useMakeChatRequest } from "@ampm/api-client";
import type {
  ChatMessageView,
  ConversationTopic,
  ConversationView,
  ConversationWeddingList,
} from "@ampm/core";

import { useAboutChoices } from "@/features/wedding-requests/use-about-choices";
import { useWhat } from "@/features/wedding-requests/use-what";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { clientMessageOptions, type ClientMessageOption } from "./raise-enquiry";

/** What a chat's own topic says its request is about; nothing for the rest. */
const ABOUT: Partial<Record<ConversationTopic, string>> = { hotel: "hotel", guest: "guests" };

export interface RequestFromChat {
  readonly conversation: ConversationView;
  /** The client's messages that are no request yet, the newest first. */
  readonly options: readonly ClientMessageOption[];
  readonly weddings: ConversationWeddingList["items"];
}

/**
 * The client's messages that can still become a request: each becomes one once.
 *
 * @example
 * messagesToTrack(messages, (id) => requestOf(id) !== undefined);
 */
export const messagesToTrack = (
  messages: readonly ChatMessageView[],
  isTracked: (messageId: string) => boolean,
): readonly ClientMessageOption[] =>
  clientMessageOptions(messages).filter(({ value }) => !isTracked(value));

/** Which of the client's messages and weddings it is; the only wedding they have needs no choosing. */
function useChosen({ options, weddings }: RequestFromChat) {
  const [messageId, chooseMessage] = useState(options[0]?.value ?? null);
  const only = weddings.length === 1 ? (weddings[0]?.id ?? null) : null;
  const [weddingId, setWeddingId] = useState<string | null>(only);
  return { messageId, chooseMessage, weddingId, setWeddingId };
}

/**
 * What makes a request of one of the client's messages, and its save: which message, which wedding where they
 * have more than one, what kind it is and what it is about. Their words are the request, so nobody writes any.
 *
 *   const form = useRequestFromChat({ conversation, options, weddings }, onClose);
 */
export function useRequestFromChat(from: RequestFromChat, onDone: () => void) {
  const { conversation, options } = from;
  const { messageId, chooseMessage, weddingId, setWeddingId } = useChosen(from);
  const what = useWhat({ kind: "question", aboutKey: ABOUT[conversation.topic] ?? null });
  const choices = useAboutChoices(weddingId);
  const [isTried, setIsTried] = useState(false);
  const make = useMakeChatRequest(conversation.id);
  const change = useSheetChange(onDone);
  const chosen = options.find(({ value }) => value === messageId);
  const save = (): void => {
    setIsTried(true);
    if (messageId === null || weddingId === null || make.isPending) return;
    change(make, { messageId, projectId: weddingId, ...what.asSent }, ({ number }) => ({
      title: `It’s request ${number}, and they know`,
      tone: "success",
    }));
  };
  const chooseWedding = (id: string): void => {
    what.forgetFunction();
    setWeddingId(id);
  };
  return {
    ...{ messageId, chooseMessage, weddingId, chooseWedding, what, choices, save },
    weddingError: isTried && weddingId === null ? "Choose which wedding it’s for" : undefined,
    // In full, where the choice shows only its opening words.
    inFull: chosen?.body === chosen?.label ? undefined : chosen?.body,
    isPending: make.isPending,
  };
}
export type RequestFromChatForm = ReturnType<typeof useRequestFromChat>;

/** The weddings one of the chat's messages may be a request for; none unless the reader may make one. */
export function useWeddingsToTrackFor(conversationId: string, mayMake: boolean) {
  return useChatWeddings(conversationId, { enabled: mayMake }).data?.items ?? [];
}
