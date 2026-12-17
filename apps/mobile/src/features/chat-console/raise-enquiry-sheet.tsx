import { useConversationContext } from "@ampm/api-client";
import type { ConversationView } from "@ampm/core";
import { Callout, Select, Sheet, Stack, Text } from "@ampm/ui";

import { NewRequestForm } from "@/features/consultancy/new-request-form";

import { EnquiryHotelPicker } from "./enquiry-hotel-picker";
import { useRaiseEnquiryForm, type ClientMessageOption } from "./raise-enquiry";

interface RaiseEnquirySheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly conversation: ConversationView;
  readonly options: readonly ClientMessageOption[];
}

/** The hotel: the conversation's own, named, or a search when it is about none yet. */
function HotelChoice({
  conversation,
  hotelId,
  onChoose,
}: {
  readonly conversation: ConversationView;
  readonly hotelId: string | null;
  readonly onChoose: (id: string) => void;
}) {
  const context = useConversationContext(conversation.hotelId ? conversation.id : null);
  if (!conversation.hotelId) return <EnquiryHotelPicker hotelId={hotelId} onChoose={onChoose} />;
  return (
    <Stack gap={1}>
      <Text variant="label">Hotel</Text>
      <Text testID="raise-enquiry-hotel">
        {context.data?.hotel?.name ?? "This conversation's hotel"}
      </Text>
    </Stack>
  );
}

/** The form, mounted only while the sheet is open, so each opening starts from the latest message. */
function RaiseEnquiryBody({
  conversation,
  options,
  onClose,
}: Omit<RaiseEnquirySheetProps, "open">) {
  const form = useRaiseEnquiryForm(conversation, options, onClose);
  return (
    <Stack gap={4}>
      <Text tone="muted">
        The enquiry is the client&apos;s: they follow it under Enquiries, and the Hotel team is
        told.
      </Text>
      <Select
        label="From the client's message"
        value={form.messageId ?? ""}
        options={options.map(({ value, label }) => ({ value, label }))}
        onChange={form.chooseMessage}
        sheetTitle="Raise it from"
        testID="raise-enquiry-message"
      />
      <HotelChoice conversation={conversation} hotelId={form.hotelId} onChoose={form.chooseHotel} />
      {form.errorText ? <Callout kind="danger" title={form.errorText} /> : null}
      {form.isOffline ? (
        <Callout kind="offline" title="You're offline. What you typed is kept; try again." />
      ) : null}
      <NewRequestForm form={form} submitLabel="Raise enquiry" />
    </Stack>
  );
}

/**
 * Turn into a request (TW-98, W4 slice 4e, D-225): raise the client's hotel-assistance enquiry from one
 * of their messages, with CP-07's fields. Done, the conversation is linked to it and the client is told.
 */
export function RaiseEnquirySheet({
  open,
  onClose,
  conversation,
  options,
}: RaiseEnquirySheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Make it an enquiry"
      size="full"
      testID="raise-enquiry-sheet"
    >
      {open ? (
        <RaiseEnquiryBody conversation={conversation} options={options} onClose={onClose} />
      ) : null}
    </Sheet>
  );
}
