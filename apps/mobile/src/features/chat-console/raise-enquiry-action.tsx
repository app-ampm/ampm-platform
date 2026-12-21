import { useState } from "react";

import { useChatMessages, useStaffAccess } from "@ampm/api-client";
import type { ConversationView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { clientMessageOptions } from "./raise-enquiry";
import { RaiseEnquirySheet } from "./raise-enquiry-sheet";

/** The enquiry grant (§5.4: SA, SM, HT; PM on their weddings); §7 then narrows who sends one. */
const ENQUIRY_CREATE_KEY = "consultancy.enquiries.create";

/**
 * "Make it an enquiry" beside the chat (W4 slice 4e, D-225), for staff who may raise one
 * (the create grant, and §7's `draft → submitted` for a client, SM or HT: D-229), while the
 * chat is about no enquiry yet and the client has written in it.
 */
export function RaiseEnquiryAction({ conversation }: { readonly conversation: ConversationView }) {
  const access = useStaffAccess();
  const canRaise =
    access.holds(ENQUIRY_CREATE_KEY) && access.moves("hotel_enquiry", "draft", "submitted");
  const messages = useChatMessages(canRaise ? conversation.id : null);
  const [open, setOpen] = useState(false);
  const options = clientMessageOptions(messages.items);
  if (!canRaise || conversation.hotelEnquiryId !== null || options.length === 0) return null;
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        fullWidth
        onPress={() => setOpen(true)}
        testID="console-raise-enquiry"
      >
        Make it an enquiry
      </Button>
      <RaiseEnquirySheet
        open={open}
        onClose={() => setOpen(false)}
        conversation={conversation}
        options={options}
      />
    </>
  );
}
