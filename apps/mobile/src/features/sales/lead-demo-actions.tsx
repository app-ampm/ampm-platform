import { useState } from "react";

import { useGrantLeadDemo, useRevokeLeadDemo } from "@ampm/api-client";
import { indianPhone, isAppError, type LeadDemoView } from "@ampm/core";
import { Button, ConfirmSheet, FormArea, Input, Text, useToast } from "@ampm/ui";

/** Shows a refusal's own message (a live demo, a mobile in use) or a plain fallback. */
function useFailureToast() {
  const toast = useToast();
  return (fallback: string) =>
    (error: Error): void => {
      toast.show({ title: isAppError(error) ? error.message : fallback, tone: "danger" });
    };
}

/** The mobile field and the grant that validates it before it goes to the server. */
function useGrantForm(leadId: string, initialPhone: string) {
  const toast = useToast();
  const failed = useFailureToast();
  const grant = useGrantLeadDemo(leadId);
  const [phone, setPhone] = useState(initialPhone);
  const [error, setError] = useState<string | undefined>(undefined);
  const onChange = (value: string): void => {
    setPhone(value);
    setError(undefined);
  };
  const onGrant = (): void => {
    const parsed = indianPhone.safeParse(phone);
    if (!parsed.success) {
      setError("Enter their mobile number");
      return;
    }
    grant.mutate(
      { phone: parsed.data },
      {
        onSuccess: () => toast.show({ title: "Demo opened", tone: "success" }),
        onError: failed("Could not open the demo"),
      },
    );
  };
  return { phone, error, onChange, onGrant, isPending: grant.isPending };
}

interface LeadDemoGrantProps {
  readonly leadId: string;
  /** The mobile to start from: the revoked demo's, else the lead's own. */
  readonly initialPhone: string;
  /** Whether the lead has an email, where the link to the demo goes (D-250). */
  readonly hasEmail: boolean;
  /** Whether a demo was granted before and revoked: the button then opens it again. */
  readonly isRegrant: boolean;
}

/**
 * Opens a lead's demo (TW-11, `crm.accounts.create`, which the server enforces). The prospect signs in
 * to the demo with a code sent to this mobile (AUTH-06), so it starts from the lead's number and Sales
 * may change it first.
 *
 *   <LeadDemoGrant leadId={lead.id} initialPhone={lead.phone ?? ""} hasEmail isRegrant={false} />
 */
export function LeadDemoGrant({ leadId, initialPhone, hasEmail, isRegrant }: LeadDemoGrantProps) {
  const form = useGrantForm(leadId, initialPhone);
  return (
    <FormArea gap={3.5}>
      <Text tone="muted" className="text-md">
        They sign in to it with a code sent to this mobile, and it has no end date.{" "}
        {hasEmail
          ? "We email them the link."
          : "This lead has no email, so send them the link yourself."}
      </Text>
      <Input
        label="Their mobile"
        value={form.phone}
        onChangeText={form.onChange}
        keyboardType="phone-pad"
        autoComplete="off"
        maxLength={20}
        errorText={form.error}
        testID="lead-demo-phone"
      />
      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        loading={form.isPending}
        onPress={form.onGrant}
        testID="lead-demo-grant"
      >
        {isRegrant ? "Open the demo again" : "Open a demo"}
      </Button>
    </FormArea>
  );
}

/**
 * Closes an open demo (`crm.accounts.update`): they are signed out at once, after a confirm.
 *
 *   <LeadDemoRevoke leadId={lead.id} demo={demo} />
 */
export function LeadDemoRevoke({ leadId, demo }: { leadId: string; demo: LeadDemoView }) {
  const toast = useToast();
  const failed = useFailureToast();
  const revoke = useRevokeLeadDemo(leadId);
  const [open, setOpen] = useState(false);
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
        description={`${demo.phone ?? "Their mobile"} is signed out and can no longer open the demo. You can open it again later.`}
        confirmLabel="Close the demo"
        destructive
        loading={revoke.isPending}
        onConfirm={onConfirm}
        testID="lead-demo-revoke-confirm"
      />
    </>
  );
}
