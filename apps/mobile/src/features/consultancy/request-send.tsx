import { Button, Row, type ButtonSize } from "@ampm/ui";

import type { AddHotelsProps, RequestFormProps } from "./request-wedding-card";

/** The page's one gold action: the request goes to AMPM, or the chat about a place begins. */
export function RequestSendButton({
  form,
  size = "md",
}: RequestFormProps & { readonly size?: ButtonSize }) {
  return (
    <Button
      size={size}
      fullWidth
      onPress={form.send}
      disabled={!form.canSend}
      loading={form.isSending}
      testID="request-send"
    >
      {form.state.target.kind === "choose" ? "Start the chat" : "Send to AMPM"}
    </Button>
  );
}

/**
 * What else the page offers, quieter than sending: asking more hotels at once, and keeping the request
 * for later (help choosing has nothing to save).
 */
export function RequestLinks({
  form,
  onAddHotels,
  className,
}: AddHotelsProps & { readonly className?: string }) {
  return (
    <Row gap={4} wrap className={className}>
      {onAddHotels ? (
        <Button variant="link" size="sm" onPress={onAddHotels} testID="request-add-hotels">
          Ask other hotels too
        </Button>
      ) : null}
      {form.saveDraft ? (
        <Button
          variant="link"
          size="sm"
          onPress={form.saveDraft}
          loading={form.isSaving}
          disabled={!form.canSend}
          testID="request-save-draft"
        >
          Save it for later
        </Button>
      ) : null}
    </Row>
  );
}
