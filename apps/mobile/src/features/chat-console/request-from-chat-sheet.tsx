import { Button, Select, Sheet, Stack, Text } from "@ampm/ui";

import { WhatFields } from "@/features/wedding-requests/what-fields";

import {
  useRequestFromChat,
  type RequestFromChat,
  type RequestFromChatForm,
} from "./request-from-chat";

interface BodyProps extends RequestFromChat {
  readonly onClose: () => void;
}

interface WeddingFieldProps extends Pick<RequestFromChat, "weddings"> {
  readonly form: RequestFromChatForm;
}

/** Which of their weddings it is for, where they have more than one. */
function WeddingField({ weddings, form }: WeddingFieldProps) {
  return (
    <Select
      label="Which wedding"
      required
      value={form.weddingId}
      options={weddings.map(({ id, name }) => ({ value: id, label: name }))}
      onChange={form.chooseWedding}
      placeholder="Choose one"
      errorText={form.weddingError}
      testID="chat-request-wedding"
    />
  );
}

/** The form, there only while the sheet is open, so each opening starts from the latest message. */
function RequestFromChatBody({ onClose, ...from }: BodyProps) {
  const form = useRequestFromChat(from, onClose);
  return (
    <Stack gap={4}>
      <Text tone="muted">
        The request is theirs, in their own words. They follow it under Requests, and the chat says
        so.
      </Text>
      <Select
        label="From their message"
        value={form.messageId}
        options={from.options.map(({ value, label }) => ({ value, label }))}
        onChange={form.chooseMessage}
        sheetTitle="Which message?"
        testID="chat-request-message"
      />
      {form.inFull ? <Text className="text-lg">{`“${form.inFull}”`}</Text> : null}
      {from.weddings.length > 1 ? <WeddingField weddings={from.weddings} form={form} /> : null}
      <WhatFields what={form.what} choices={form.choices} />
      <Button fullWidth loading={form.isPending} onPress={form.save} testID="chat-request-submit">
        Make it a request
      </Button>
    </Stack>
  );
}

/**
 * Make it a request (TW-98, AC-37.2, D-321): one of the client's messages becomes a request the team works on
 * and both sides follow. The chat itself decides nothing.
 *
 *   <RequestFromChatSheet open={isOpen} onClose={close} {...{ conversation, options, weddings }} />
 */
export function RequestFromChatSheet({ open, ...body }: BodyProps & { readonly open: boolean }) {
  return (
    <Sheet
      open={open}
      onClose={body.onClose}
      title="Make it a request"
      size="full"
      testID="chat-request-sheet"
    >
      {open ? <RequestFromChatBody {...body} /> : null}
    </Sheet>
  );
}
