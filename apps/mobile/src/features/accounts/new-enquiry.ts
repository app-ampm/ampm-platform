import { useState } from "react";

import { useCreateStaffEnquiry } from "@ampm/api-client";
import type { AccountContactView } from "@ampm/core";
import { useToast } from "@ampm/ui";

import { raiseFailure } from "@/features/chat-console/raise-enquiry";
import {
  EMPTY_REQUEST_DRAFT,
  formErrors,
  toCreateRequest,
  type NewRequestDraft,
  type NewRequestForm,
} from "@/features/consultancy/new-request.form";

import { relationLabel } from "./accounts.format";

/** A client the enquiry can be opened for, as the picker lists them. */
export interface EnquiryClientOption {
  readonly value: string;
  readonly label: string;
}

/**
 * The account's contacts who sign in to the portal: an enquiry is the client's, so it is opened for one
 * of them (D-229), named with how they relate to the wedding. A contact with no login is left out.
 *
 * @example
 * enquiryClientOptions(account.contacts)[0]?.label; // "Riya Sharma (bride)"
 */
export function enquiryClientOptions(
  contacts: readonly AccountContactView[],
): EnquiryClientOption[] {
  return contacts.flatMap((contact) =>
    contact.userId
      ? [{ value: contact.userId, label: `${contact.name} (${relationLabel(contact.relation)})` }]
      : [],
  );
}

/** The CP-07 form's state, opened by staff for one of the account's clients, about a chosen hotel. */
export interface NewEnquiryForm extends NewRequestForm {
  readonly requesterId: string | undefined;
  readonly chooseRequester: (id: string) => void;
  readonly hotelId: string | null;
  readonly chooseHotel: (id: string) => void;
}

/** Sends the enquiry once the form makes a request, then says what happened and closes. */
function useCreateSubmit(accountId: string, onDone: () => void) {
  const toast = useToast();
  const create = useCreateStaffEnquiry();
  const submit = (requesterId: string | undefined, request: ReturnType<typeof toCreateRequest>) => {
    if (!request || !requesterId || create.isPending) return;
    create.mutate(
      { ...request, accountId, requesterId },
      {
        onSuccess: (result) => {
          const title = result.existing
            ? "They already have an open enquiry there"
            : "Enquiry sent";
          toast.show({ title, tone: "success" });
          onDone();
        },
      },
    );
  };
  return { create, submit };
}

/**
 * The New enquiry sheet's state (D-229): the client it is for (the first with a login, to start), the
 * hotel, and CP-07's fields. Done, it tells what happened (sent, or the account's open enquiry about
 * that hotel already stands) and closes.
 */
export function useNewEnquiryForm(
  accountId: string,
  options: readonly EnquiryClientOption[],
  onDone: () => void,
): NewEnquiryForm {
  const [requesterId, setRequesterId] = useState(options[0]?.value);
  const [hotelId, setHotelId] = useState<string | null>(null);
  const [draft, setDraft] = useState<NewRequestDraft>(EMPTY_REQUEST_DRAFT);
  const request = hotelId ? toCreateRequest(hotelId, draft) : null;
  const { create, submit } = useCreateSubmit(accountId, onDone);
  return {
    draft,
    update: (key, value) => setDraft((current) => ({ ...current, [key]: value })),
    errors: formErrors(draft),
    canSubmit: request !== null && requesterId !== undefined,
    isSubmitting: create.isPending,
    ...raiseFailure(create.isError ? create.error : null),
    submit: () => submit(requesterId, request),
    requesterId,
    chooseRequester: setRequesterId,
    hotelId,
    chooseHotel: setHotelId,
  };
}
