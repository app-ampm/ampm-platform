import type { AccountContactView } from "@ampm/core";
import { Callout, Select, Sheet, Stack, Text } from "@ampm/ui";

import { EnquiryHotelPicker } from "@/features/chat-console/enquiry-hotel-picker";
import { NewRequestForm } from "@/features/consultancy/new-request-form";

import { enquiryClientOptions, useNewEnquiryForm, type EnquiryClientOption } from "./new-enquiry";

interface NewEnquirySheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly accountId: string;
  readonly contacts: readonly AccountContactView[];
}

/** The form, mounted only while the sheet is open, so each opening starts empty. */
function NewEnquiryBody({
  accountId,
  options,
  onClose,
}: {
  readonly accountId: string;
  readonly options: readonly EnquiryClientOption[];
  readonly onClose: () => void;
}) {
  const form = useNewEnquiryForm(accountId, options, onClose);
  return (
    <Stack gap={4}>
      <Text tone="muted">
        The enquiry is the client&apos;s: they follow it in their portal and are told it is open.
      </Text>
      <Select
        label="For"
        value={form.requesterId ?? ""}
        options={[...options]}
        onChange={form.chooseRequester}
        sheetTitle="Open it for"
        testID="new-enquiry-client"
      />
      <EnquiryHotelPicker hotelId={form.hotelId} onChoose={form.chooseHotel} />
      {form.errorText ? <Callout kind="danger" title={form.errorText} /> : null}
      {form.isOffline ? (
        <Callout kind="offline" title="You're offline. What you typed is kept; try again." />
      ) : null}
      <NewRequestForm form={form} submitLabel="Send enquiry" />
    </Stack>
  );
}

/**
 * New enquiry on the client hub (W5 slice 5e, D-229): Sales or the Hotel team open a hotel-assistance
 * enquiry for one of the account's clients with CP-07's fields; it is submitted as the client's own. An
 * account with no one signed in to the portal gets the reason instead of the form.
 */
export function NewEnquirySheet({ open, onClose, accountId, contacts }: NewEnquirySheetProps) {
  const options = enquiryClientOptions(contacts);
  return (
    <Sheet open={open} onClose={onClose} title="New enquiry" size="full" testID="new-enquiry-sheet">
      {!open ? null : options.length === 0 ? (
        <Callout kind="info" title="No one on this account signs in to the portal yet">
          Invite a contact first; the enquiry is theirs to follow.
        </Callout>
      ) : (
        <NewEnquiryBody accountId={accountId} options={options} onClose={onClose} />
      )}
    </Sheet>
  );
}
