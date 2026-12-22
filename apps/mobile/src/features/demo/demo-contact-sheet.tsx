import { useEffect, useState } from "react";

import { useDemoContact } from "@ampm/api-client";
import { isAppError, type DemoContactKind } from "@ampm/core";
import { Button, FilterChip, Input, Row, Sheet, Stack, Text, useToast } from "@ampm/ui";

import {
  buildDemoContact,
  DEMO_CONTACT_KINDS,
  demoContactKindLabel,
  emptyDemoContact,
  type DemoContactDraft,
} from "./demo-contact.form";

/** Says how the send went: received, or why not (a burst past the hourly cap names itself). */
function useSendToasts(onSent: () => void) {
  const toast = useToast();
  return {
    onSuccess: () => {
      toast.show({
        title: "Sent to AMPM",
        description: "Your AMPM contact will be in touch.",
        tone: "success",
      });
      onSent();
    },
    onError: (failure: Error) => {
      const limited = isAppError(failure) && failure.code === "rate_limited";
      toast.show({ title: limited ? failure.message : "Could not send it", tone: "danger" });
    },
  };
}

/** The draft, its error and the send, reset each time the sheet opens on a kind. */
function useDemoContactForm(kind: DemoContactKind | null, onClose: () => void) {
  const contact = useDemoContact();
  const toasts = useSendToasts(onClose);
  const [draft, setDraft] = useState<DemoContactDraft>(emptyDemoContact(kind ?? "call"));
  const [error, setError] = useState<string | undefined>(undefined);
  useEffect(() => {
    if (kind) setDraft(emptyDemoContact(kind));
    setError(undefined);
  }, [kind]);
  const patch = (next: Partial<DemoContactDraft>): void => {
    setDraft((prev) => ({ ...prev, ...next }));
    setError(undefined);
  };
  const send = (): void => {
    const built = buildDemoContact(draft);
    if (built.ok) contact.mutate(built.body, toasts);
    else setError(built.error);
  };
  return { draft, error, patch, send, isSending: contact.isPending };
}

type ContactForm = ReturnType<typeof useDemoContactForm>;

/** The two asks as single-select chips; the chosen one carries a check, never colour alone. */
function KindChips({ form }: { readonly form: ContactForm }) {
  return (
    <Row gap={2} wrap testID="demo-contact-kind">
      {DEMO_CONTACT_KINDS.map((option) => (
        <FilterChip
          key={option}
          label={demoContactKindLabel(option)}
          selected={option === form.draft.kind}
          icon={option === form.draft.kind ? "check" : undefined}
          onPress={() => form.patch({ kind: option })}
        />
      ))}
    </Row>
  );
}

/** What the ask is, the time that suits (a call only) and the text. */
function DemoContactFields({ form }: { readonly form: ContactForm }) {
  const isCall = form.draft.kind === "call";
  return (
    <Stack gap={4}>
      <KindChips form={form} />
      <Text variant="bodySmall" tone="body">
        {isCall
          ? "A 15 to 20 minute call with AMPM about your wedding and the hotels you like."
          : "Ask anything about the hotels, the destinations or how AMPM works."}
      </Text>
      {isCall ? (
        <Input
          label="A time that suits you (optional)"
          value={form.draft.preferredTime}
          onChangeText={(preferredTime) => form.patch({ preferredTime })}
          placeholder="e.g. weekday evenings"
          maxLength={120}
          testID="demo-contact-time"
        />
      ) : null}
      <Input
        label={isCall ? "Anything we should know (optional)" : "Your question"}
        value={form.draft.message}
        onChangeText={(message) => form.patch({ message })}
        multiline
        maxLength={2000}
        errorText={form.error}
        testID="demo-contact-message"
      />
    </Stack>
  );
}

export interface DemoContactSheetProps {
  /** The ask the sheet opens on, or null when it is closed. */
  readonly kind: DemoContactKind | null;
  readonly onClose: () => void;
}

/**
 * Talk to AMPM from the demo (DM-01, Flow 1): ask for the optional 15 to 20 minute call, with a time
 * that suits, or ask a question. It goes to the prospect's AMPM contact.
 *
 *   <DemoContactSheet kind={asking} onClose={() => setAsking(null)} />
 */
export function DemoContactSheet({ kind, onClose }: DemoContactSheetProps) {
  const form = useDemoContactForm(kind, onClose);
  return (
    <Sheet
      open={kind !== null}
      onClose={onClose}
      title="Talk to AMPM"
      testID="demo-contact-sheet"
      footer={
        <Button fullWidth loading={form.isSending} onPress={form.send} testID="demo-contact-send">
          {form.draft.kind === "call" ? "Request the call" : "Send the question"}
        </Button>
      }
    >
      <DemoContactFields form={form} />
    </Sheet>
  );
}
