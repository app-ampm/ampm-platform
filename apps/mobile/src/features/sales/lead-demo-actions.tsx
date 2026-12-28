import { useState } from "react";

import { useGrantLeadDemo, useRevokeLeadDemo } from "@ampm/api-client";
import { formatPhone, isAppError, type LeadDemoView, type LeadView } from "@ampm/core";
import { Button, ConfirmSheet, FormArea, Input, PhoneInput, Text, useToast } from "@ampm/ui";

import {
  buildDemoGrant,
  demoGrantDraft,
  type DemoGrantDraft,
  type DemoGrantErrors,
} from "./lead-demo.form";

/** Shows a refusal's own message (a live demo, a mobile or email in use) or a plain fallback. */
function useFailureToast() {
  const toast = useToast();
  return (fallback: string) =>
    (error: Error): void => {
      toast.show({ title: isAppError(error) ? error.message : fallback, tone: "danger" });
    };
}

/** What was typed and the grant that checks it before it goes to the server. */
function useGrantForm({ lead, demo }: LeadDemoGrantProps) {
  const toast = useToast();
  const failed = useFailureToast();
  const grant = useGrantLeadDemo(lead.id);
  const [draft, setDraft] = useState(() => demoGrantDraft(lead, demo));
  const [errors, setErrors] = useState<DemoGrantErrors>({});
  const change = (next: Partial<DemoGrantDraft>): void => {
    setDraft((current) => ({ ...current, ...next }));
    setErrors({});
  };
  const onGrant = (): void => {
    const built = buildDemoGrant(draft);
    if (built.errors) {
      setErrors(built.errors);
      return;
    }
    grant.mutate(built.request, {
      onSuccess: () => toast.show({ title: "Demo opened", tone: "success" }),
      onError: failed("Could not open the demo"),
    });
  };
  return { draft, errors, change, onGrant, isPending: grant.isPending };
}

interface LeadDemoGrantProps {
  readonly lead: LeadView;
  /** The demo that was closed, which the button opens again; null when there was none. */
  readonly demo: LeadDemoView | null;
}

/**
 * Opens a lead's demo by hand (TW-11, `crm.accounts.create`, which the server enforces): for a lead someone added, one
 * who never typed their code, and one whose demo was closed (D-442). The prospect signs in with a code sent to this
 * mobile and email, so it starts from the lead's own and Sales may change them first.
 *
 *   <LeadDemoGrant lead={lead} demo={null} />
 */
export function LeadDemoGrant({ lead, demo }: LeadDemoGrantProps) {
  const form = useGrantForm({ lead, demo });
  const hasEmail = Boolean(lead.email ?? form.draft.email.trim());
  return (
    <FormArea gap={3.5}>
      <Text tone="muted" className="text-md">
        They sign in with a code we send to this mobile and email. One of the two is enough.{" "}
        {hasEmail ? "We email them the link." : "With no email, send them the link yourself."}
      </Text>
      <PhoneInput
        label="Their mobile"
        value={form.draft.phone}
        onChange={(phone) => form.change({ phone })}
        autoComplete="off"
        errorText={form.errors.phone}
        testID="lead-demo-phone"
      />
      <Input
        label="Their email"
        value={form.draft.email}
        onChangeText={(email) => form.change({ email })}
        keyboardType="email-address"
        autoComplete="off"
        errorText={form.errors.email}
        testID="lead-demo-email"
      />
      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        loading={form.isPending}
        onPress={form.onGrant}
        testID="lead-demo-grant"
      >
        {demo ? "Open the demo again" : "Open a demo"}
      </Button>
    </FormArea>
  );
}

/**
 * Closes an open demo (`crm.accounts.update`): they are signed out at once, after a confirm, and asking again on the
 * website does not open it (D-442).
 *
 *   <LeadDemoRevoke leadId={lead.id} demo={demo} />
 */
export function LeadDemoRevoke({ leadId, demo }: { leadId: string; demo: LeadDemoView }) {
  const toast = useToast();
  const failed = useFailureToast();
  const revoke = useRevokeLeadDemo(leadId);
  const [open, setOpen] = useState(false);
  const who = demo.phone ? formatPhone(demo.phone) : (demo.email ?? "They");
  const onConfirm = (): void =>
    revoke.mutate(undefined, {
      onSuccess: () => {
        setOpen(false);
        toast.show({ title: "Demo closed", tone: "success" });
      },
      onError: failed("Could not close the demo"),
    });
  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        className="self-start"
        onPress={() => setOpen(true)}
        testID="lead-demo-revoke"
      >
        Close the demo
      </Button>
      <ConfirmSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Close this demo?"
        description={`${who} will be signed out. The website won’t open it for them again, but you can.`}
        confirmLabel="Close the demo"
        destructive
        loading={revoke.isPending}
        onConfirm={onConfirm}
        testID="lead-demo-revoke-confirm"
      />
    </>
  );
}
