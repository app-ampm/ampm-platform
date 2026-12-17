import { useState } from "react";

import { useRaiseChatEnquiry } from "@ampm/api-client";
import {
  isAppError,
  type ChatMessageView,
  type ConversationView,
  type HotelEnquiryCreateRequest,
} from "@ampm/core";
import { useToast } from "@ampm/ui";

import type { NewRequestForm } from "@/features/consultancy/use-new-request";
import {
  EMPTY_REQUEST_DRAFT,
  formErrors,
  toCreateRequest,
  type NewRequestDraft,
} from "@/features/consultancy/new-request.form";

/** How much of a client message names it in the picker. */
const MESSAGE_LABEL_LENGTH = 60;

/** A client message to raise the enquiry from, as the picker lists it. */
export interface ClientMessageOption {
  readonly value: string;
  readonly label: string;
  readonly body: string;
}

/**
 * The client's own messages, newest first, each named by its opening words: the enquiry is raised
 * from one of them, and its writer becomes the requester (D-225).
 *
 * @example
 * clientMessageOptions(messages)[0]?.value; // the latest client message's id
 */
export function clientMessageOptions(messages: readonly ChatMessageView[]): ClientMessageOption[] {
  return messages
    .filter((message) => message.senderType === "client")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((message) => ({
      value: message.id,
      body: message.body,
      label:
        message.body.length > MESSAGE_LABEL_LENGTH
          ? `${message.body.slice(0, MESSAGE_LABEL_LENGTH - 1)}…`
          : message.body,
    }));
}

/** What a refused raise shows: offline keeps the draft; otherwise the API's first reason, by its field. */
export function raiseFailure(error: Error | null): {
  isOffline: boolean;
  errorText: string | undefined;
} {
  const failure = error && isAppError(error) ? error : null;
  const isOffline = failure?.code === "network_error";
  const reason = failure?.details?.[0]?.message ?? failure?.message;
  return { isOffline, errorText: isOffline ? undefined : reason };
}

/** Sends the raise once the form makes a request, then says what happened and closes. */
function useRaiseSubmit(
  conversationId: string,
  messageId: string | undefined,
  payload: HotelEnquiryCreateRequest | null,
  onDone: () => void,
) {
  const toast = useToast();
  const raise = useRaiseChatEnquiry();
  const submit = (): void => {
    if (!payload || !messageId || raise.isPending) return;
    raise.mutate(
      { id: conversationId, messageId, enquiry: payload },
      {
        onSuccess: (result) => {
          const title = result.existing ? "Linked to the open enquiry" : "Enquiry raised";
          toast.show({ title, tone: "success" });
          onDone();
        },
      },
    );
  };
  return { raise, submit };
}

/** The CP-07 form's state, raised by staff from a message, with the message and the hotel chosen. */
export interface RaiseEnquiryForm extends NewRequestForm {
  readonly messageId: string | undefined;
  readonly chooseMessage: (id: string) => void;
  readonly hotelId: string | null;
  readonly chooseHotel: (id: string) => void;
}

/**
 * The sheet's state: the client's request (the CP-07 fields, the message's words as its note), the
 * message it comes from, and the hotel (the conversation's when it is about one). Done, it tells what
 * happened (raised, or joined to the open enquiry for that hotel) and closes.
 */
export function useRaiseEnquiryForm(
  conversation: ConversationView,
  options: readonly ClientMessageOption[],
  onDone: () => void,
): RaiseEnquiryForm {
  const [messageId, setMessageId] = useState(options[0]?.value);
  const [picked, setPicked] = useState<string | null>(null);
  const [draft, setDraft] = useState<NewRequestDraft>({
    ...EMPTY_REQUEST_DRAFT,
    notes: options[0]?.body ?? "",
  });
  const hotelId = conversation.hotelId ?? picked;
  const payload = hotelId ? toCreateRequest(hotelId, draft) : null;
  const { raise, submit } = useRaiseSubmit(conversation.id, messageId, payload, onDone);
  return {
    draft,
    update: (key, value) => setDraft((current) => ({ ...current, [key]: value })),
    errors: formErrors(draft),
    canSubmit: payload !== null && messageId !== undefined,
    isSubmitting: raise.isPending,
    ...raiseFailure(raise.isError ? raise.error : null),
    submit,
    messageId,
    chooseMessage: setMessageId,
    hotelId,
    chooseHotel: setPicked,
  };
}
